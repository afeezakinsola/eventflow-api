
const Event = require("../models/eventModel");
const asyncHandler = require("../middleware/asyncHandler");
const uploadToCloudinary = require("../utils/uploadToCloudinary");
const cloudinary = require("../config/cloudinary");

// ==========================================
// GET ALL EVENTS (PUBLIC)
// Search and pagination
// ==========================================

exports.getEvents = async (req, res) => {
  try {
    const { name } = req.query;

    // Convert pagination parameters to numbers.
    const pageNumber = Number(req.query.page ?? 1);
    const limitNumber = Number(req.query.limit ?? 10);

    // Validate page number.
    if (
      !Number.isInteger(pageNumber) ||
      pageNumber < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be a positive integer.",
      });
    }

    // Validate limit.
    if (
      !Number.isInteger(limitNumber) ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Limit must be between 1 and 100.",
      });
    }

    // Build the database filter.
    const query = {};

    if (name !== undefined) {
      if (typeof name !== "string") {
        return res.status(400).json({
          success: false,
          message: "Name must be a string.",
        });
      }

      const trimmedName = name.trim();

      if (trimmedName) {
        // Escape special regex characters in the search term.
        const escapedName = trimmedName.replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        );

        query.name = {
          $regex: `^${escapedName}`,
          $options: "i",
        };
      }
    }

    // Calculate the number of documents to skip.
    const skip = (pageNumber - 1) * limitNumber;

    // Fetch events, newest first.
    const events = await Event.find(query)
      .skip(skip)
      .limit(limitNumber)
      .sort({ createdAt: -1 });

    // Count matching events.
    const total = await Event.countDocuments(query);

    return res.status(200).json({
      success: true,
      page: pageNumber,
      totalPages: Math.ceil(total / limitNumber),
      totalResults: total,
      results: events.length,
      data: events,
    });
  } catch (error) {
    console.error("Pagination error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

// ==========================================
// CREATE EVENT (ADMIN ONLY)
// Supports optional image upload
// ==========================================

exports.createEvent = asyncHandler(async (req, res) => {
  const { name, date, location, price, description } = req.body;

  // Default image details when no image is uploaded.
  let imageData = {
    imageUrl: "",
    imagePublicId: "",
  };

  // Upload event image to Cloudinary if provided.
  if (req.file) {
    imageData = await uploadToCloudinary(req.file.buffer);
  }

  try {
    // Save event details and image information.
    const event = await Event.create({
      name,
      date,
      location,
      price,
      description,
      imageUrl: imageData.imageUrl,
      imagePublicId: imageData.imagePublicId,
    });

    return res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    // Clean up uploaded image if database creation fails.
    if (imageData.imagePublicId) {
      try {
        await cloudinary.uploader.destroy(
          imageData.imagePublicId
        );
      } catch (cleanupError) {
        console.error(
          "Cloudinary cleanup failed:",
          cleanupError.message
        );
      }
    }

    throw error;
  }
});

// ==========================================
// UPDATE EVENT (ADMIN ONLY)
// Supports text updates and image replacement
// ==========================================

exports.updateEvent = asyncHandler(async (req, res) => {
  // Find the existing event.
  const event = await Event.findById(req.params.id);

  if (!event) {
    return res.status(404).json({
      success: false,
      message: "Event not found",
    });
  }

  // Keep existing image unless a new one is uploaded.
  let newImageData = null;

  // Upload replacement image if provided.
  if (req.file) {
    newImageData = await uploadToCloudinary(req.file.buffer);
  }

  // Preserve existing values when fields are omitted.
  const updateData = {
    name: req.body.name ?? event.name,
    date: req.body.date ?? event.date,
    location: req.body.location ?? event.location,
    price: req.body.price ?? event.price,
    description: req.body.description ?? event.description,
  };

  // Add new image details if an image was uploaded.
  if (newImageData) {
    updateData.imageUrl = newImageData.imageUrl;
    updateData.imagePublicId = newImageData.imagePublicId;
  }

  try {
    // Update event in MongoDB.
    const updatedEvent = await Event.findByIdAndUpdate(
      req.params.id,
      updateData,
      {
        new: true,
        runValidators: true,
      }
    );

    // Delete old Cloudinary image after successful update.
    if (newImageData && event.imagePublicId) {
      try {
        await cloudinary.uploader.destroy(
          event.imagePublicId
        );
      } catch (cleanupError) {
        console.error(
          "Old image deletion failed:",
          cleanupError.message
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Event updated successfully",
      event: updatedEvent,
    });
  } catch (error) {
    // Remove newly uploaded image if database update fails.
    if (newImageData) {
      try {
        await cloudinary.uploader.destroy(
          newImageData.imagePublicId
        );
      } catch (cleanupError) {
        console.error(
          "Cloudinary cleanup failed:",
          cleanupError.message
        );
      }
    }

    throw error;
  }
});

// ==========================================
// DELETE EVENT (ADMIN ONLY)
// Also removes its Cloudinary image
// ==========================================

exports.deleteEvent = asyncHandler(async (req, res) => {
  // Find event before deleting it.
  const event = await Event.findById(req.params.id);

  if (!event) {
    return res.status(404).json({
      success: false,
      message: "Event not found",
    });
  }

  // Delete event from MongoDB first.
  await Event.findByIdAndDelete(req.params.id);

  // Delete associated Cloudinary image if available.
  if (event.imagePublicId) {
    try {
      await cloudinary.uploader.destroy(
        event.imagePublicId
      );
    } catch (error) {
      console.error(
        "Cloudinary image deletion failed:",
        error.message
      );
    }
  }

  return res.status(200).json({
    success: true,
    message: "Event deleted successfully",
  });
});