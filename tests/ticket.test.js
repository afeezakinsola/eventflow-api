
const request = require("supertest");

jest.mock("../models/ticketModel", () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

const Ticket = require("../models/ticketModel");
const app = require("../app");

describe("Ticket Verification API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /api/v1/tickets/verify/:ticketId", () => {
    test("should verify a valid ticket and mark it as used atomically", async () => {
      const updatedTicket = {
        ticketId: "123456",
        email: "test@example.com",
        isUsed: true,
      };

      Ticket.findOneAndUpdate.mockResolvedValue(updatedTicket);

      const response = await request(app)
        .get("/api/v1/tickets/verify/123456");

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe("✅ Ticket valid");

      expect(Ticket.findOneAndUpdate).toHaveBeenCalledWith(
        {
          ticketId: "123456",
          isUsed: { $ne: true },
        },
        {
          $set: { isUsed: true },
        },
        {
          new: true,
          runValidators: true,
        },
      );

      expect(Ticket.findOne).not.toHaveBeenCalled();
    });

    test("should reject a ticket that does not exist", async () => {
      Ticket.findOneAndUpdate.mockResolvedValue(null);
      Ticket.findOne.mockResolvedValue(null);

      const response = await request(app)
        .get("/api/v1/tickets/verify/999999");

      expect(response.statusCode).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("❌ Invalid ticket");

      expect(Ticket.findOne).toHaveBeenCalledWith({
        ticketId: "999999",
      });
    });

    test("should reject a ticket that has already been used", async () => {
      Ticket.findOneAndUpdate.mockResolvedValue(null);

      Ticket.findOne.mockResolvedValue({
        ticketId: "123456",
        isUsed: true,
      });

      const response = await request(app)
        .get("/api/v1/tickets/verify/123456");

      expect(response.statusCode).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("⚠️ Ticket already used");
    });

    test("should return 500 if the database query fails", async () => {
      Ticket.findOneAndUpdate.mockRejectedValue(
        new Error("Database connection failed"),
      );

      const response = await request(app)
        .get("/api/v1/tickets/verify/123456");

      expect(response.statusCode).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Server Error");
    });
  });
});
