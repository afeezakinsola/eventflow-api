
const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    date: String,

    location: String,

    price: Number,

    description: String,

    // Cloudinary image URL
    imageUrl: {
      type: String,
      default: "",
    },

    // Cloudinary public ID for image management
    imagePublicId: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);