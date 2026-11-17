
const superAdminOnly = (req, res, next) => {
  // Only the designated Super Admin can create other administrators.
  if (!req.admin || req.admin.isSuperAdmin !== true) {
    return res.status(403).json({
      success: false,
      message: "Access denied. Super Admin privileges required.",
    });
  }

  next();
};

module.exports = superAdminOnly;
