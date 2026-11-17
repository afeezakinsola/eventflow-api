
const express = require("express");
const router = express.Router();

const validate = require("../middleware/validate");

const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const superAdminOnly = require("../middleware/superAdminMiddleware");

const {
  registerSchema,
  loginSchema,
  createAdminSchema,
} = require("../validators/authValidator");

const {
  setupAdmin,
  loginAdmin,
  createAdmin,
} = require("../controllers/authController");

// One-time first administrator setup
router.post("/setup", validate(registerSchema), setupAdmin);

// Administrator login
router.post("/login", validate(loginSchema), loginAdmin);

// Create another administrator (Super Admin only)
router.post(
  "/admins",
  protect,
  adminOnly,
  superAdminOnly,
  validate(createAdminSchema),
  createAdmin
);

module.exports = router;
