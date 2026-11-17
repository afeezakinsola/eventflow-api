
const logger = require("../utils/logger");

const errorHandler = (err, req, res, next) => {
  logger.error("Unhandled application error", {
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
  });

  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";

  // Handle Multer file upload errors.
  if (err.name === "MulterError") {
    statusCode = 400;

    if (err.code === "LIMIT_FILE_SIZE") {
      message = "Image must not exceed 5MB.";
    } else if (err.code === "LIMIT_FILE_COUNT") {
      message = "Only one image is allowed.";
    } else {
      message = "Image upload failed. Please check your file.";
    }
  }

  // Handle unsupported image formats.
  if (
    err.message ===
    "Only JPEG, PNG, and WebP images are allowed"
  ) {
    statusCode = 400;
    message = err.message;
  }

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode === 500
        ? "Internal Server Error"
        : message,
  });
};

module.exports = errorHandler;
