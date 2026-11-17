
const multer = require("multer");

// Store uploaded images temporarily in memory.
const storage = multer.memoryStorage();

// Only allow specific image formats.
const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const fileFilter = (req, file, cb) => {
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error("Only JPEG, PNG, and WebP images are allowed"),
      false
    );
  }
};

// Configure Multer.
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // Maximum 5MB
    files: 1, // Only one image per request
  },
});

module.exports = upload;
