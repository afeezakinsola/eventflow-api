const Joi = require("joi");

// Reusable event date validation
const eventDateSchema = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((value, helpers) => {
    // Check that the date is a real calendar date.
    const parsedDate = new Date(`${value}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== value
    ) {
      return helpers.error("date.format");
    }

    // Get today's date in Nigeria.
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lagos",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (value <= today) {
      return helpers.error("date.min");
    }

    return value;
  })
  .messages({
    "string.pattern.base":
      "Date must use YYYY-MM-DD format, e.g. 2027-05-21.",
    "date.format": "Please enter a valid calendar date.",
    "date.min":
      "Event date cannot be in the past. Choose a future date.",
  });

// CREATE EVENT VALIDATION
exports.createEventSchema = Joi.object({
  name: Joi.string().trim().required(),
  price: Joi.number().min(0).required(),
  location: Joi.string().trim().required(),
  date: eventDateSchema.required(),
  description: Joi.string().allow("").optional(),
});

// UPDATE EVENT VALIDATION
exports.updateEventSchema = Joi.object({
  name: Joi.string().trim(),
  price: Joi.number().min(0),
  location: Joi.string().trim(),
  date: eventDateSchema,
  description: Joi.string().allow(""),
})
  .min(1)
  .messages({
    "object.min": "Provide at least one field to update.",
  });