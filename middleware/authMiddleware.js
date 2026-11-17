
const jwt = require("jsonwebtoken");
const Admin = require("../models/adminModel");
const logger = require("../utils/logger");
const protect = async (req, res, next) => {
  try {
    let token;

    // Check whether the request contains a Bearer token.
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];

      // Verify the JWT using the application's secret.
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Find the admin associated with the token.
      const admin = await Admin.findById(decoded.id).select("-password");

      // Reject the request if the admin no longer exists.
      if (!admin) {
        return res.status(401).json({
          success: false,
          message: "Admin account no longer exists",
        });
      }

      // Attach the authenticated admin to the request.
      req.admin = admin;

      next();
    } else {
      return res.status(401).json({
        success: false,
        message: "Not authorized, no token",
      });
    }
  } catch (error) {
logger.warn("Authentication error", {
  message: error.message,
});
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

module.exports = protect;