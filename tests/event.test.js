
const request = require("supertest");

// Mock Event model.
jest.mock("../models/eventModel", () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
}));

// Mock Admin model.
jest.mock("../models/adminModel", () => ({
  findById: jest.fn(),
}));

// Mock JWT.
jest.mock("jsonwebtoken", () => ({
  verify: jest.fn(),
}));

// Prevent real emails and Mailjet initialization.
jest.mock("../utils/sendEmail", () => jest.fn());

const Event = require("../models/eventModel");
const Admin = require("../models/adminModel");
const jwt = require("jsonwebtoken");
const app = require("../app");

describe("Event API", () => {
  const adminToken = "valid-admin-token";

  // Reusable mock for the Event.find() query chain.
  const mockEventQuery = (events = []) => {
    Event.find.mockReturnValue({
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      sort: jest.fn().mockResolvedValue(events),
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Default authentication: valid admin.
    jwt.verify.mockReturnValue({ id: "admin123" });

    Admin.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: "admin123",
        role: "admin",
      }),
    });
  });

  // ==========================================
  // GET EVENTS
  // ==========================================

  describe("GET /api/v1/events", () => {
    test("should return all events", async () => {
      const events = [
        {
          _id: "event123",
          name: "Tech Conference",
          price: 10000,
        },
      ];

      mockEventQuery(events);
      Event.countDocuments.mockResolvedValue(1);

      const response = await request(app)
        .get("/api/v1/events");

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.totalResults).toBe(1);
    });

    test("should return events with pagination", async () => {
      const events = [
        { _id: "event123", name: "Tech Conference" },
      ];

      mockEventQuery(events);
      Event.countDocuments.mockResolvedValue(25);

      const response = await request(app)
        .get("/api/v1/events?page=2&limit=5");

      expect(response.statusCode).toBe(200);
      expect(response.body.page).toBe(2);
      expect(response.body.totalPages).toBe(5);
      expect(response.body.totalResults).toBe(25);
      expect(response.body.results).toBe(1);

      // Page 2 with limit 5 should skip the first 5 events.
      expect(Event.find().skip).toHaveBeenCalledWith(5);
    });

    test("should reject page zero", async () => {
      const response = await request(app)
        .get("/api/v1/events?page=0");

      expect(response.statusCode).toBe(400);
      expect(response.body.success).toBe(false);
      expect(Event.find).not.toHaveBeenCalled();
    });

    test("should reject negative page numbers", async () => {
      const response = await request(app)
        .get("/api/v1/events?page=-2");

      expect(response.statusCode).toBe(400);
      expect(Event.find).not.toHaveBeenCalled();
    });

    test("should reject non-numeric page values", async () => {
      const response = await request(app)
        .get("/api/v1/events?page=abc");

      expect(response.statusCode).toBe(400);
      expect(Event.find).not.toHaveBeenCalled();
    });

    test("should reject non-numeric limits", async () => {
      const response = await request(app)
        .get("/api/v1/events?limit=abc");

      expect(response.statusCode).toBe(400);
      expect(Event.find).not.toHaveBeenCalled();
    });

    test("should reject limits above 100", async () => {
      const response = await request(app)
        .get("/api/v1/events?limit=150");

      expect(response.statusCode).toBe(400);
      expect(Event.find).not.toHaveBeenCalled();
    });

    test("should reject a limit of zero", async () => {
      const response = await request(app)
        .get("/api/v1/events?limit=0");

      expect(response.statusCode).toBe(400);
      expect(Event.find).not.toHaveBeenCalled();
    });

    test("should search events by name", async () => {
      const events = [
        { _id: "event123", name: "Tech Conference" },
      ];

      mockEventQuery(events);
      Event.countDocuments.mockResolvedValue(1);

      const response = await request(app)
        .get("/api/v1/events?name=Tech");

      expect(response.statusCode).toBe(200);
      expect(response.body.data).toHaveLength(1);

      expect(Event.find).toHaveBeenCalledWith({
        name: {
          $regex: "^Tech",
          $options: "i",
        },
      });
    });

    test("should safely handle special regex characters in search", async () => {
      mockEventQuery([]);
      Event.countDocuments.mockResolvedValue(0);

      const response = await request(app)
        .get("/api/v1/events?name=.*");

      expect(response.statusCode).toBe(200);

      expect(Event.find).toHaveBeenCalledWith({
        name: {
          $regex: "^\\.\\*",
          $options: "i",
        },
      });
    });

    test("should return an empty result when no events match", async () => {
      mockEventQuery([]);
      Event.countDocuments.mockResolvedValue(0);

      const response = await request(app)
        .get("/api/v1/events?name=Nonexistent");

      expect(response.statusCode).toBe(200);
      expect(response.body.data).toHaveLength(0);
      expect(response.body.totalResults).toBe(0);
      expect(response.body.totalPages).toBe(0);
    });
  });

  // ==========================================
  // CREATE EVENT
  // ==========================================

  describe("POST /api/v1/events", () => {
    test("should reject an invalid JWT token", async () => {
      jwt.verify.mockImplementationOnce(() => {
        throw new Error("Invalid token");
      });

      const response = await request(app)
        .post("/api/v1/events")
        .set("Authorization", "Bearer invalid-token")
        .send({
          name: "Tech Conference",
          date: "2027-12-25",
          location: "Lagos",
          price: 10000,
        });

      expect(response.statusCode).toBe(401);
      expect(Event.create).not.toHaveBeenCalled();
    });

    test("should reject an expired JWT token", async () => {
      jwt.verify.mockImplementationOnce(() => {
        const error = new Error("Token expired");
        error.name = "TokenExpiredError";
        throw error;
      });

      const response = await request(app)
        .post("/api/v1/events")
        .set("Authorization", "Bearer expired-token")
        .send({
          name: "Tech Conference",
          date: "2027-12-25",
          location: "Lagos",
          price: 10000,
        });

      expect(response.statusCode).toBe(401);
      expect(Event.create).not.toHaveBeenCalled();
    });

    test("should reject a valid token when the admin account no longer exists", async () => {
      Admin.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const response = await request(app)
        .post("/api/v1/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Tech Conference",
          date: "2027-12-25",
          location: "Lagos",
          price: 10000,
        });

      expect(response.statusCode).toBe(401);
      expect(Event.create).not.toHaveBeenCalled();
    });

    test("should create an event when an admin provides valid data", async () => {
      const event = {
        name: "Tech Conference",
        date: "2027-12-25",
        location: "Lagos",
        price: 10000,
        description: "Developer conference",
      };

      Event.create.mockResolvedValue(event);

      const response = await request(app)
        .post("/api/v1/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(event);

      expect(response.statusCode).toBe(201);
      expect(response.body.success).toBe(true);
      expect(Event.create).toHaveBeenCalled();
    });

    test("should reject event creation without a name", async () => {
      const response = await request(app)
        .post("/api/v1/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          date: "2027-12-25",
          location: "Lagos",
          price: 10000,
        });

      expect(response.statusCode).toBe(400);
      expect(Event.create).not.toHaveBeenCalled();
    });

    test("should reject event creation without authentication", async () => {
      const response = await request(app)
        .post("/api/v1/events")
        .send({
          name: "Tech Conference",
          date: "2027-12-25",
          location: "Lagos",
          price: 10000,
        });

      expect(response.statusCode).toBe(401);
      expect(Event.create).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // UPDATE EVENT
  // ==========================================

  describe("PUT /api/v1/events/:id", () => {
    test("should update an event", async () => {
      Event.findById.mockResolvedValue({
        _id: "event123",
        name: "Old Event",
      });

      Event.findByIdAndUpdate.mockResolvedValue({
        _id: "event123",
        name: "Updated Event",
      });

      const response = await request(app)
        .put("/api/v1/events/event123")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Updated Event" });

      expect(response.statusCode).toBe(200);
      expect(response.body.event.name).toBe("Updated Event");
    });

    test("should reject an empty update request", async () => {
      const response = await request(app)
        .put("/api/v1/events/event123")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({});

      expect(response.statusCode).toBe(400);
      expect(Event.findById).not.toHaveBeenCalled();
    });

    test("should return 404 when event does not exist", async () => {
      Event.findById.mockResolvedValue(null);

      const response = await request(app)
        .put("/api/v1/events/event123")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Updated Event" });

      expect(response.statusCode).toBe(404);
    });
  });

  // ==========================================
  // DELETE EVENT
  // ==========================================

  describe("DELETE /api/v1/events/:id", () => {
    test("should delete an existing event", async () => {
      Event.findById.mockResolvedValue({
        _id: "event123",
        imagePublicId: "",
      });

      Event.findByIdAndDelete.mockResolvedValue({
        _id: "event123",
      });

      const response = await request(app)
        .delete("/api/v1/events/event123")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.statusCode).toBe(200);
      expect(Event.findByIdAndDelete).toHaveBeenCalledWith("event123");
    });

    test("should return 404 when event does not exist", async () => {
      Event.findById.mockResolvedValue(null);

      const response = await request(app)
        .delete("/api/v1/events/event123")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.statusCode).toBe(404);
      expect(Event.findByIdAndDelete).not.toHaveBeenCalled();
    });
  });
});