
const axios = require("axios");
const crypto = require("crypto");

const eventModel = require("../models/eventModel");
const Ticket = require("../models/ticketModel");
const sendEmail = require("../utils/sendEmail");
const generateQR = require("../utils/generateQR");
const ticketTemplate = require("../utils/emailTemplate");

const asyncHandler = require("../middleware/asyncHandler");
const { initializePaymentSchema } = require("../validators/paymentValidator");
const logger = require("../utils/logger");

// Initialize a payment with Paystack
exports.initializePayment = asyncHandler(async (req, res) => {
  const { error } = initializePaymentSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  try {
    const { email, eventId } = req.body;

    const event = await eventModel.findById(eventId);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    const amount = event.price * 100;

    const response = await axios.post(
      "https://api.paystack.co/transaction/initialize",
      {
        email,
        amount,
        metadata: {
          eventID: event._id.toString(),
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
      },
    );

    logger.info("Payment initialized successfully", {
      email,
      eventId,
      amount,
    });

    return res.json(response.data);
  } catch (error) {
    logger.error("Payment initialization failed", {
      message: error.message,
      paystackError: error.response?.data,
      stack: error.stack,
    });

    return res.status(500).json({
      error: "Payment failed",
    });
  }
});

// Generate the QR code and deliver the ticket email.
// The ticket is already saved before this function runs.
const deliverTicketEmail = async (ticket, eventData) => {
  try {
    // Record that another delivery attempt has started.
    ticket.emailStatus = "pending";
    ticket.emailAttempts = (ticket.emailAttempts || 0) + 1;
    ticket.lastEmailError = null;

    await ticket.save();

    const qrData =
      `https://event-ticket-api.onrender.com/api/v1/tickets/verify/${ticket.ticketId}`;

    const qrImage = await generateQR(qrData);

    if (!qrImage) {
      throw new Error("QR code generation failed");
    }

    const html = ticketTemplate({
      eventName: ticket.eventName,
      ticketId: ticket.ticketId,
      reference: ticket.reference,
      date: eventData.date,
      location: eventData.location,
      qrImage,
    });

    await sendEmail(
      ticket.email,
      "Your Ticket 🎟️",
      html,
      qrImage,
    );

    // Mark delivery successful only after the email provider accepts it.
    ticket.emailStatus = "sent";
    ticket.emailSentAt = new Date();
    ticket.lastEmailError = null;

    await ticket.save();

    logger.info("Ticket email sent successfully", {
      email: ticket.email,
      ticketId: ticket.ticketId,
      reference: ticket.reference,
      attempts: ticket.emailAttempts,
    });
  } catch (error) {
    // Keep the existing ticket so a later webhook can retry delivery.
    ticket.emailStatus = "failed";
    ticket.lastEmailError = error.message;

    await ticket.save();

    logger.error("Ticket email delivery failed", {
      ticketId: ticket.ticketId,
      reference: ticket.reference,
      attempts: ticket.emailAttempts,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

// Secure Paystack webhook
exports.handleWebhook = asyncHandler(async (req, res) => {
  try {
    const signature = req.headers["x-paystack-signature"];
    const secretKey = process.env.PAYSTACK_SECRET_KEY;

    // Check that all signature verification requirements exist.
    if (!req.rawBody || !signature || !secretKey) {
      logger.warn("Webhook signature verification prerequisites missing");
      return res.sendStatus(401);
    }

    // Calculate the expected Paystack signature.
    const expectedHash = crypto
      .createHmac("sha512", secretKey)
      .update(req.rawBody)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedHash, "hex");
    const receivedBuffer = Buffer.from(signature, "hex");

    // Reject invalid signatures using a timing-safe comparison.
    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      logger.warn("Invalid Paystack webhook signature");
      return res.sendStatus(401);
    }

    logger.info("Paystack signature verified");

    const webhookEvent = req.body;

    logger.info("Paystack webhook received", {
      event: webhookEvent?.event,
    });

    // We only need to process successful charges.
    if (webhookEvent?.event !== "charge.success") {
      return res.sendStatus(200);
    }

    const paymentData = webhookEvent.data;

    const email = paymentData?.customer?.email;
    const reference = paymentData?.reference;
    const eventId = paymentData?.metadata?.eventID;

    if (!email || !reference) {
      logger.error("Webhook is missing customer email or payment reference");
      return res.sendStatus(400);
    }

    // Look for a ticket created by an earlier webhook attempt.
    let ticket = await Ticket.findOne({ reference });

    if (ticket) {
      // A successfully delivered ticket must not be emailed again.
      if (ticket.emailStatus === "sent") {
        logger.info("Duplicate webhook ignored; ticket email already sent", {
          reference,
          ticketId: ticket.ticketId,
        });

        return res.sendStatus(200);
      }

      logger.warn("Existing ticket found; retrying email delivery", {
        reference,
        ticketId: ticket.ticketId,
        emailStatus: ticket.emailStatus,
      });
    } else {
      // An event ID is required when creating a new ticket.
      if (!eventId) {
        logger.warn("No event ID found in Paystack metadata", {
          reference,
        });

        return res.sendStatus(400);
      }

      const eventData = await eventModel.findById(eventId);

      if (!eventData) {
        logger.warn("Event not found during webhook processing", {
          eventId,
          reference,
        });

        return res.sendStatus(404);
      }

      // Generate a unique six-digit ticket ID.
      const ticketId = String(
        Math.floor(100000 + Math.random() * 900000),
      );

      try {
        // Save the ticket before attempting QR generation or email delivery.
        ticket = await Ticket.create({
          email,
          eventName: eventData.name,
          eventId: eventData._id,
          ticketId,
          reference,
          paidAt: new Date(),
          emailStatus: "pending",
        });

        logger.info("Ticket created successfully", {
          ticketId,
          email,
          eventName: eventData.name,
          reference,
        });
      } catch (error) {
        // Another simultaneous webhook may have created this reference.
        if (error.code !== 11000) {
          throw error;
        }

        ticket = await Ticket.findOne({ reference });

        if (!ticket) {
          throw error;
        }

        logger.warn("Ticket already exists; using existing ticket", {
          reference,
          ticketId: ticket.ticketId,
        });
      }
    }

    // Load the event associated with this ticket.
    const eventData = await eventModel.findById(ticket.eventId);

    if (!eventData) {
      logger.error("Ticket event could not be found", {
        reference,
        ticketId: ticket.ticketId,
      });

      return res.sendStatus(500);
    }

    // Deliver or retry delivery using the same ticket.
    await deliverTicketEmail(ticket, eventData);

    return res.sendStatus(200);
  } catch (error) {
    logger.error("Webhook processing failed", {
      message: error.message,
      stack: error.stack,
    });

    // A non-200 response tells Paystack that processing did not complete.
    return res.sendStatus(500);
  }
});