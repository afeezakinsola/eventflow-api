
const validate = (schema) => {
  return (req, res, next) => {
    // Ensure req.body is always an object.
    req.body = req.body || {};

    // Validate the text fields sent in the request.
    const { error, value } = schema.validate(req.body);

    if (error) {
      // Allow image-only updates when an image was uploaded.
      const isImageOnlyUpdate =
        req.file &&
        Object.keys(req.body).length === 0 &&
        req.method === "PUT";

      if (isImageOnlyUpdate) {
        return next();
      }

      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }

    // Use Joi's converted and validated values.
    req.body = value;

    next();
  };
};

module.exports = validate;
