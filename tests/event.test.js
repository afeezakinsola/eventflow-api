
const request = require("supertest");

// Mock Event model
jest.mock("../models/eventModel", () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
}));

// Mock Admin model
jest.mock("../models/adminModel", () => ({
  findById: jest.fn(),
}));

// Mock JWT
jest.mock("jsonwebtoken", () => ({
  verify: jest.fn(),
}));

// Prevent real emails and Mailjet initialization
jest.mock("../utils/sendEmail", () => jest.fn());

const Event = require("../models/eventModel");
const Admin = require("../models/adminModel");
const jwt = require("jsonwebtoken");
const app = require("../app");

describe("Event API", () => {
  const adminToken = "valid-admin-token";

  beforeEach(() => {
    jest.clearAllMocks();

    // Default authentication: valid admin
    jwt.verify.mockReturnValue({ id: "admin123" });

    Admin.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: "admin123",
        role: "admin",
      }),
    });
  });

  describe("GET /api/v1/events", () => {
    test("should return all events", async () => {
      const events = [
        {
          _id: "event123",
          name: "Tech Conference",
          price: 10000,
        },
      ];

      Event.find.mockReturnValue({
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        sort: jest.fn().mockResolvedValue(events),
      });

      Event.countDocuments.mockResolvedValue(1);

      const response = await request(app)
        .get("/api/v1/events");

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });
  });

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
      const event = {        name: "Tech Conference",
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

  describe("DELETE /api/v1/events/:id", () => {
    test("should delete an existing event", async () => {
      const deleteOne = jest.fn().mockResolvedValue();

      Event.findById.mockResolvedValue({
        _id: "event123",
        deleteOne,
      });

      const response = await request(app)
        .delete("/api/v1/events/event123")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.statusCode).toBe(200);
      expect(deleteOne).toHaveBeenCalled();
    });

    test("should return 404 when event does not exist", async () => {
      Event.findById.mockResolvedValue(null);

      const response = await request(app)
        .delete("/api/v1/events/event123")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.statusCode).toBe(404);
    });
  });
});
