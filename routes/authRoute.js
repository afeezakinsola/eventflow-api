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

/**
 * @swagger
 * tags:
 *   name: Admin Authentication
 *   description: Administrator authentication and account management
 */

/**
 * @swagger
 * /api/v1/auth/setup:
 *   post:
 *     summary: Set up the first administrator
 *     tags: [Admin Authentication]
 *     description: One-time setup endpoint. Only succeeds when no administrator account exists.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Registration details required by the registerSchema validator.
 *     responses:
 *       201:
 *         description: First administrator created successfully
 *       400:
 *         description: Setup unavailable or invalid registration details
 */
router.post("/setup", validate(registerSchema), setupAdmin);

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Administrator login
 *     tags: [Admin Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Login credentials required by the loginSchema validator.
 *     responses:
 *       200:
 *         description: Administrator logged in successfully
 *       401:
 *         description: Invalid login credentials
 */
router.post("/login", validate(loginSchema), loginAdmin);

/**
 * @swagger
 * /api/v1/auth/admins:
 *   post:
 *     summary: Create another administrator
 *     tags: [Admin Authentication]
 *     description: Only an authenticated Super Admin can create another administrator.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Administrator details required by the createAdminSchema validator.
 *     responses:
 *       201:
 *         description: Administrator created successfully
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Super Admin privileges required
 */
router.post(
  "/admins",
  protect,
  adminOnly,
  superAdminOnly,
  validate(createAdminSchema),
  createAdmin
);

module.exports = router;