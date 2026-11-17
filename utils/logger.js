
const { createLogger, format, transports } = require("winston");

// Detect when Jest is running.
const isTestEnvironment = process.env.NODE_ENV === "test";

const logger = createLogger({
  level: "info",

  format: format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.json(),
  ),

  defaultMeta: { service: "event-ticket-api" },

  transports: [
    // Only print logs to the terminal outside tests.
    ...(isTestEnvironment ? [] : [new transports.Console()]),

    // Keep writing logs to files.
    new transports.File({
      filename: "logs/error.log",
      level: "error",
    }),

    new transports.File({
      filename: "logs/combined.log",
    }),
  ],
});

module.exports = logger;
