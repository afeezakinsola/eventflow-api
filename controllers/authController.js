
const Admin = require("../models/adminModel");
const generateToken = require("../utils/generateToken");
const asyncHandler = require("../middleware/asyncHandler");
const crypto = require("crypto");

// ONE-TIME FIRST ADMIN SETUP
exports.setupAdmin = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // The setup key must be configured in the backend environment.
  const setupKey = process.env.ADMIN_SETUP_KEY;
  const providedKey = req.headers["x-admin-setup-key"];

  if (!setupKey) {
    return res.status(503).json({
      success: false,
      message: "Admin setup is not configured",
    });
  }

  // Check that the supplied setup key is correct.
  if (
    typeof providedKey !== "string" ||
    Buffer.byteLength(providedKey) !== Buffer.byteLength(setupKey) ||
    !crypto.timingSafeEqual(
      Buffer.from(providedKey),
      Buffer.from(setupKey)
    )
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid setup key",
    });
  }

  // Only allow setup when no administrator exists.
  const adminCount = await Admin.countDocuments();

  if (adminCount > 0) {
    return res.status(403).json({
      success: false,
      message: "Admin setup has already been completed",
    });
  }

  // Create the first administrator.
  const admin = await Admin.create({
    name,
    email,
    password,
    isSuperAdmin: true,
  });

  return res.status(201).json({
    success: true,
    message: "First admin created successfully",
    token: generateToken(admin._id),
    admin: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
    },
  });
});

// ADMIN LOGIN
exports.loginAdmin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const admin = await Admin.findOne({ email });

  if (!admin) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  const isMatch = await admin.matchPassword(password);

  if (!isMatch) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Login successful",
    token: generateToken(admin._id),
    admin: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
    },
  });
});


// CREATE A NEW ADMINISTRATOR
exports.createAdmin = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // Check whether an admin with this email already exists.
  const existingAdmin = await Admin.findOne({ email });

  if (existingAdmin) {
    return res.status(409).json({
      success: false,
      message: "An administrator with this email already exists",
    });
  }

  // Create the new admin.
  // isSuperAdmin defaults to false in the Admin model.
  const admin = await Admin.create({
    name,
    email,
    password,
  });

  return res.status(201).json({
    success: true,
    message: "Administrator created successfully",
    admin: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      isSuperAdmin: admin.isSuperAdmin,
    },
  });
});
