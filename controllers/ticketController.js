
const Ticket = require("../models/ticketModel");
const logger = require("../utils/logger");

// Verify a ticket using an atomic database update
exports.verifyTicket = async (req, res) => {
  const { ticketId } = req.params;

  try {
    // Find an unused ticket and mark it as used in ONE operation.
    // Only one simultaneous request can successfully update it.
    const ticket = await Ticket.findOneAndUpdate(
      {
        ticketId: String(ticketId),
        isUsed: { $ne: true },
      },
      {
        $set: { isUsed: true },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    // If no ticket was updated, determine why.
    if (!ticket) {
      const existingTicket = await Ticket.findOne({
        ticketId: String(ticketId),
      });

      // The ticket doesn't exist.
      if (!existingTicket) {
        return res.status(404).json({
          success: false,
          message: "❌ Invalid ticket",
        });
      }

      // The ticket exists but has already been used.
      return res.status(400).json({
        success: false,
        message: "⚠️ Ticket already used",
      });
    }

    logger.info("Ticket verified successfully", {
      ticketId,
    });

    return res.json({
      success: true,
      message: "✅ Ticket valid",
      data: ticket,
    });
  } catch (error) {
    logger.error("Ticket verification failed", {
      ticketId,
      message: error.message,
      stack: error.stack,
    });

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};
