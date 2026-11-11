
const request = require("supertest");
const crypto = require("crypto");

// Mock external services and database models
jest.mock("axios", () => ({
  post: jest.fn(),
}));

jest.mock("../models/eventModel", () => ({
  findById: jest.fn(),
}));

jest.mock("../models/ticketModel", () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

jest.mock("../utils/sendEmail", () => jest.fn());
jest.mock("../utils/generateQR", () => jest.fn());
jest.mock("../utils/emailTemplate", () => jest.fn());

const axios = require("axios");
const Event = require("../models/eventModel");
const Ticket = require("../models/ticketModel");
const sendEmail = require("../utils/sendEmail");
const generateQR = require("../utils/generateQR");
const ticketTemplate = require("../utils/emailTemplate");

const app = require("../app");

describe("Payment API", () => {
  const secretKey = "test-paystack-secret";

  const eventId = "507f1f77bcf86cd799439011";

  const eventData = {
    _id: {
      toString: () => eventId,
    },
    name: "Tech Conference",
    date: "2027-12-25",
    location: "Lagos",
    price: 10000,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    process.env.PAYSTACK_SECRET_KEY = secretKey;

    Event.findById.mockResolvedValue(eventData);

    Ticket.findOne.mockResolvedValue(null);

    Ticket.create.mockResolvedValue({
  email: "test@example.com",
  eventName: "Tech Conference",
  eventId: eventData._id,
  ticketId: "123456",
  reference: "PAY-123",

  // Email delivery tracking fields
  emailStatus: "pending",
  emailAttempts: 0,
  emailSentAt: null,
  lastEmailError: null,

  // Simulate the Mongoose document save() method
  save: jest.fn().mockResolvedValue(true),
});

    axios.post.mockResolvedValue({
      data: {
        status: true,
        message: "Authorization URL created",
        data: {
          authorization_url: "https://checkout.paystack.com/test",
          reference: "PAY-123",
        },
      },
    });

    generateQR.mockResolvedValue("test-qr-image");

    ticketTemplate.mockReturnValue("<h1>Your Ticket</h1>");

    sendEmail.mockResolvedValue(true);
  });

  describe("POST /api/v1/payment/initialize", () => {
    test("should initialize payment with valid details", async () => {
      const response = await request(app)
        .post("/api/v1/payment/initialize")
        .send({
          email: "test@example.com",
          eventId,
        });

      expect(response.statusCode).toBe(200);

      expect(response.body.status).toBe(true);

      expect(axios.post).toHaveBeenCalledWith(
        "https://api.paystack.co/transaction/initialize",
        expect.objectContaining({
          email: "test@example.com",
          amount: 1000000,
          metadata: {
            eventID: eventId,
          },
        }),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: `Bearer ${secretKey}`,
          }),
        }),
      );
    });

    test("should reject an invalid email address", async () => {
      const response = await request(app)
        .post("/api/v1/payment/initialize")
        .send({
          email: "invalid-email",
          eventId,
        });

      expect(response.statusCode).toBe(400);

      expect(axios.post).not.toHaveBeenCalled();
    });

    test("should reject payment when event does not exist", async () => {
      Event.findById.mockResolvedValue(null);

      const response = await request(app)
        .post("/api/v1/payment/initialize")
        .send({
          email: "test@example.com",
          eventId,
        });

      expect(response.statusCode).toBe(404);

      expect(axios.post).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/v1/payment/webhook", () => {
    test("should reject webhook without a signature", async () => {
      const response = await request(app)
        .post("/api/v1/payment/webhook")
        .send({
          event: "charge.success",
        });

      expect(response.statusCode).toBe(401);

      expect(Ticket.create).not.toHaveBeenCalled();
    });

        test("should retain the ticket and mark email as failed when email delivery fails", async () => {
      const ticket = {
        email: "test@example.com",
        eventName: "Tech Conference",
        eventId: eventData._id,
        ticketId: "123456",
        reference: "PAY-123",
        emailStatus: "pending",
        emailAttempts: 0,
        emailSentAt: null,
        lastEmailError: null,
        save: jest.fn().mockResolvedValue(true),
      };

      Ticket.create.mockResolvedValue(ticket);
      sendEmail.mockRejectedValueOnce(new Error("Mailjet delivery failed"));

      const payload = JSON.stringify({
        event: "charge.success",
        data: {
          customer: { email: "test@example.com" },
          reference: "PAY-123",
          metadata: { eventID: eventId },
        },
      });

      const signature = crypto
        .createHmac("sha512", secretKey)
        .update(payload)
        .digest("hex");

      const response = await request(app)
        .post("/api/v1/payment/webhook")
        .set("Content-Type", "application/json")
        .set("x-paystack-signature", signature)
        .send(payload);

      expect(response.statusCode).toBe(500);

      // The ticket must remain saved, even though email delivery failed.
      expect(Ticket.create).toHaveBeenCalledTimes(1);

      expect(ticket.emailStatus).toBe("failed");
      expect(ticket.emailAttempts).toBe(1);
      expect(ticket.lastEmailError).toBe("Mailjet delivery failed");

      expect(ticket.save).toHaveBeenCalledTimes(2);
    });

    test("should retry email delivery using an existing failed ticket", async () => {
      const existingTicket = {
        email: "test@example.com",
        eventName: "Tech Conference",
        eventId: eventData._id,
        ticketId: "123456",
        reference: "PAY-123",
        emailStatus: "failed",
        emailAttempts: 1,
        emailSentAt: null,
        lastEmailError: "Previous email failure",
        save: jest.fn().mockResolvedValue(true),
      };

      Ticket.findOne.mockResolvedValue(existingTicket);

      // Simulate another temporary email failure.
      sendEmail.mockRejectedValueOnce(new Error("Mailjet temporarily unavailable"));

      const payload = JSON.stringify({
        event: "charge.success",
        data: {
          customer: { email: "test@example.com" },
          reference: "PAY-123",
          metadata: { eventID: eventId },
        },
      });

      const signature = crypto
        .createHmac("sha512", secretKey)
        .update(payload)
        .digest("hex");

      const response = await request(app)
        .post("/api/v1/payment/webhook")
        .set("Content-Type", "application/json")
        .set("x-paystack-signature", signature)
        .send(payload);

      expect(response.statusCode).toBe(500);

      // Do not create another ticket for the same payment.
      expect(Ticket.create).not.toHaveBeenCalled();

      expect(Ticket.findOne).toHaveBeenCalledWith({
        reference: "PAY-123",
      });

      expect(existingTicket.emailStatus).toBe("failed");
      expect(existingTicket.emailAttempts).toBe(2);

      expect(existingTicket.lastEmailError).toBe(
        "Mailjet temporarily unavailable",
      );
    });

    test("should mark the ticket as sent after a successful email retry", async () => {
      const existingTicket = {
        email: "test@example.com",
        eventName: "Tech Conference",
        eventId: eventData._id,
        ticketId: "123456",
        reference: "PAY-123",
        emailStatus: "failed",
        emailAttempts: 1,
        emailSentAt: null,
        lastEmailError: "Previous email failure",
        save: jest.fn().mockResolvedValue(true),
      };

      Ticket.findOne.mockResolvedValue(existingTicket);
      sendEmail.mockResolvedValueOnce(true);

      const payload = JSON.stringify({
        event: "charge.success",
        data: {
          customer: { email: "test@example.com" },
          reference: "PAY-123",
          metadata: { eventID: eventId },
        },
      });

      const signature = crypto
        .createHmac("sha512", secretKey)
        .update(payload)
        .digest("hex");

      const response = await request(app)
        .post("/api/v1/payment/webhook")
        .set("Content-Type", "application/json")
        .set("x-paystack-signature", signature)
        .send(payload);

      expect(response.statusCode).toBe(200);

      // The original ticket is reused.
      expect(Ticket.create).not.toHaveBeenCalled();

      expect(sendEmail).toHaveBeenCalledTimes(1);

      expect(existingTicket.emailStatus).toBe("sent");
      expect(existingTicket.emailAttempts).toBe(2);
      expect(existingTicket.emailSentAt).toBeInstanceOf(Date);
      expect(existingTicket.lastEmailError).toBeNull();

      expect(existingTicket.save).toHaveBeenCalledTimes(2);
    });
    
    test("should reject webhook with an invalid signature", async () => {
      const payload = JSON.stringify({
        event: "charge.success",
        data: {},
      });

      const response = await request(app)
        .post("/api/v1/payment/webhook")
        .set("Content-Type", "application/json")
        .set("x-paystack-signature", "invalid-signature")
        .send(payload);

      expect(response.statusCode).toBe(401);

      expect(Ticket.create).not.toHaveBeenCalled();
    });

    test("should create a ticket after a valid successful payment webhook", async () => {
      const payload = JSON.stringify({
        event: "charge.success",
        data: {
          customer: {
            email: "test@example.com",
          },
          reference: "PAY-123",
          metadata: {
            eventID: eventId,
          },
        },
      });

      const signature = crypto
        .createHmac("sha512", secretKey)
        .update(payload)
        .digest("hex");

      const response = await request(app)
        .post("/api/v1/payment/webhook")
        .set("Content-Type", "application/json")
        .set("x-paystack-signature", signature)
        .send(payload);

      expect(response.statusCode).toBe(200);

      expect(Ticket.findOne).toHaveBeenCalledWith({
        reference: "PAY-123",
      });

      expect(Ticket.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "test@example.com",
          eventName: "Tech Conference",
          eventId: eventData._id,
          reference: "PAY-123",
        }),
      );

      expect(generateQR).toHaveBeenCalled();

      expect(ticketTemplate).toHaveBeenCalled();

      expect(sendEmail).toHaveBeenCalledWith(
        "test@example.com",
        "Your Ticket 🎟️",
        "<h1>Your Ticket</h1>",
        "test-qr-image",
      );
    });

    test("should ignore a duplicate payment webhook", async () => {
    Ticket.findOne.mockResolvedValue({
  reference: "PAY-123",
  ticketId: "123456",
  emailStatus: "sent",
});

      const payload = JSON.stringify({
        event: "charge.success",
        data: {
          customer: {
            email: "test@example.com",
          },
          reference: "PAY-123",
          metadata: {
            eventID: eventId,
          },
        },
      });

      const signature = crypto
        .createHmac("sha512", secretKey)
        .update(payload)
        .digest("hex");

      const response = await request(app)
        .post("/api/v1/payment/webhook")
        .set("Content-Type", "application/json")
        .set("x-paystack-signature", signature)
        .send(payload);

      expect(response.statusCode).toBe(200);

      expect(Ticket.create).not.toHaveBeenCalled();

      expect(sendEmail).not.toHaveBeenCalled();
    });
  });
});
