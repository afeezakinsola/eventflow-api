
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const hpp = require("hpp");
const morgan = require("morgan");

const logger = require("./utils/logger");
const { client, httpRequestDuration } = require("./utils/metric");
const { apiLimiter } = require("./middleware/rateLimiter");
const errorHandler = require("./middleware/errorHandler");
const { swaggerUi, specs } = require("./config/swagger");

const app = express();

// Trust the proxy used by platforms such as Render.
app.set("trust proxy", 1);

// Capture the original request body for Paystack webhook verification.
app.use(
  express.json({
    limit: "10mb",
    verify: (req, res, buf) => {
      if (req.originalUrl.startsWith("/api/v1/payment/webhook")) {
        req.rawBody = Buffer.from(buf);
      }
    },
  })
);

app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Swagger documentation.
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

// Send Morgan HTTP logs to Winston.
const stream = {
  write: (message) => logger.info(message.trim()),
};

app.use(
  morgan("combined", {
    stream,
    skip: () => process.env.NODE_ENV === "test",
  })
);

// Prometheus HTTP request duration metric.
app.use((req, res, next) => {
  const end = httpRequestDuration.startTimer();

  res.on("finish", () => {
    end({
      method: req.method,
      route: req.route?.path || req.originalUrl,
      status: res.statusCode,
    });
  });

  next();
});

// Security middleware.
app.use(helmet());
app.use(hpp());

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://localhost:5173",
      "https://event-ticket-frontend-xi.vercel.app",
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    credentials: true,
  })
);

// General API rate limiting.
app.use("/api", apiLimiter);

// API routes.
app.use("/api/v1/auth", require("./routes/authRoute"));
app.use("/api/v1/events", require("./routes/eventRoutes"));
app.use("/api/v1/payment", require("./routes/paymentRoutes"));
app.use("/api/v1/tickets", require("./routes/ticketRoutes"));

// Health check.
app.get("/", (req, res) => {
  res.send("API running...");
});

// Prometheus metrics endpoint.
app.get("/metrics", async (req, res, next) => {
  try {
    res.set("Content-Type", client.register.contentType);
    res.end(await client.register.metrics());
  } catch (error) {
    next(error);
  }
});

// Centralized error handler MUST come after routes.
app.use(errorHandler);

module.exports = app;
