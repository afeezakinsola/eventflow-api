
const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
  {
    // Customer information
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    eventName: {
      type: String,
      required: true,
    },

    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },

    // Ticket identification
    ticketId: {
      type: String,
      required: true,
      unique: true,
    },

    // Paystack payment reference
    reference: {
      type: String,
      required: true,
      unique: true,
    },

    paidAt: {
      type: Date,
      required: true,
    },

    // Ticket scanning status
    isUsed: {
      type: Boolean,
      default: false,
    },

    // Email delivery tracking
    emailStatus: {
      type: String,
      enum: ["pending", "sent", "failed"],
      default: "pending",
    },

    emailSentAt: {
      type: Date,
      default: null,
    },

    emailAttempts: {
      type: Number,
      default: 0,
    },

    lastEmailError: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Ticket", ticketSchema);
