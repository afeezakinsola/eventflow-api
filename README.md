# EventFlow API

A secure RESTful event ticketing and management API for creating events, processing payments, generating QR-code tickets, and delivering tickets to customers through email.

Built with **Node.js, Express.js, and MongoDB**, EventFlow integrates Paystack for payment processing, Cloudinary for event image storage, and Mailjet for transactional email delivery.

## Project Links

| Resource | Link |
|---|---|
| Live API | https://event-ticket-api.onrender.com |
| Swagger API Documentation | https://event-ticket-api.onrender.com/api-docs |
| GitHub Repository | https://github.com/afeezakinsola/eventflow-api |

## Features

### 1. Event Management
- Create, update, and delete events.
- Retrieve available events.
- Upload event images using Cloudinary.
- Validate event information before saving.
- Replace existing event images with automatic cleanup of unused files.
- Restrict event management operations to authenticated administrators.

### 2. Authentication and Authorization
- Secure administrator authentication using JSON Web Tokens (JWT).
- Password hashing with bcrypt.
- Role-based access control.
- Super Admin privileges for creating additional administrators.
- Regular administrators can manage events but cannot create other administrators.
- Protected routes using authentication middleware.

### 3. Payment Integration
- Paystack payment initialization.
- Secure webhook verification using HMAC SHA512.
- Payment reference validation.
- Idempotency protection to prevent duplicate payment processing.
- Automatic ticket creation after successful payment verification.

### 4. Ticket Management
- Generate unique tickets after successful payments.
- Generate QR codes for tickets.
- Store ticket and payment information in MongoDB.
- Deliver generated tickets to customers through email using Mailjet.

### 5. Event Image Uploads
- Cloudinary image storage.
- Multer memory storage for file handling.
- Supports JPEG, PNG, and WebP images.
- Maximum image upload size of 5MB.
- Automatic cleanup of replaced or unused images.

### 6. API Documentation
- Swagger/OpenAPI documentation.
- Interactive API testing through `/api-docs`.

### 7. Security and Validation
- Helmet for HTTP security headers.
- HPP protection against HTTP parameter pollution.
- Rate limiting.
- CORS configuration.
- Joi request validation.
- JWT authentication.
- Password hashing.
- Paystack webhook signature verification.

### 8. Logging and Monitoring
- Winston for application logging.
- Morgan for HTTP request logging.
- Prometheus metrics endpoint at `/metrics`.

### 9. Automated Testing
- Jest for automated testing.
- Supertest for API endpoint testing.
- Tests covering application, events, payments, and tickets.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | Backend framework |
| MongoDB | Database |
| Mongoose | MongoDB object modelling |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Joi | Request validation |
| Paystack | Payment processing |
| Cloudinary | Event image storage |
| Multer | File upload handling |
| Mailjet | Transactional email |
| QRCode | QR-code generation |
| Swagger | API documentation |
| Winston | Application logging |
| Morgan | HTTP request logging |
| Prometheus | Application metrics |
| Helmet | HTTP security |
| HPP | Parameter pollution protection |
| Jest | Automated testing |
| Supertest | API testing |

## System Architecture

EventFlow follows a modular Express.js architecture, separating routes, controllers, models, middleware, validators, and utility functions.

```text
                    CUSTOMER
                       |
                       v
                 EXPRESS API
                       |
          +------------+------------+
          |            |            |
          v            v            v
      Event API    Payment API   Ticket API
          |            |            |
          v            v            v
       MongoDB       Paystack     MongoDB
                        |
                        v
                     Webhook
                        |
                        v
                 Ticket Creation
                        |
                 +------+------+
                 |             |
                 v             v
              QR Code      Mailjet Email
```

### Administrator Workflow

```text
                ADMIN LOGIN
                     |
                     v
              JWT Authentication
                     |
                     v
                ADMIN DASHBOARD
                     |
             +-------+--------+
             |                |
             v                v
       Event Management   Admin Management
             |                |
             v                v
          MongoDB        Super Admin Only
```

## Project Structure

The project uses a modular folder structure. The following is a high-level representation; filenames should reflect the actual files in the repository.

```text
eventflow-api/
│
├── config/
│   ├── cloudinary.js
│   └── database.js
│
├── controllers/
│   ├── authController.js
│   ├── eventController.js
│   ├── paymentController.js
│   └── ticketController.js
│
├── middleware/
│   ├── adminMiddleware.js
│   ├── authMiddleware.js
│   ├── superAdminMiddleware.js
│   ├── uploadMiddleware.js
│   └── validate.js
│
├── models/
│   ├── adminModel.js
│   ├── eventModel.js
│   └── ticketModel.js
│
├── routes/
│   ├── authRoute.js
│   ├── eventRoutes.js
│   ├── paymentRoutes.js
│   └── ticketRoutes.js
│
├── utils/
│   ├── logger.js
│   ├── uploadToCloudinary.js
│   └── ...
│
├── validators/
│   ├── authValidator.js
│   └── ...
│
├── tests/
│   ├── app.test.js
│   ├── event.test.js
│   ├── payment.test.js
│   └── ticket.test.js
│
├── logs/
├── app.js
├── server.js
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## API Endpoints

Base URL:

```text
https://event-ticket-api.onrender.com
```

### Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/v1/auth/setup` | Create the initial Super Admin | Initial setup only |
| POST | `/api/v1/auth/login` | Authenticate an administrator | Public |
| POST | `/api/v1/auth/admins` | Create another administrator | Super Admin |

### Events

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/v1/events` | Retrieve events | Public |
| POST | `/api/v1/events` | Create an event | Admin |
| PUT | `/api/v1/events/:id` | Update an event | Admin |
| DELETE | `/api/v1/events/:id` | Delete an event | Admin |

### Payments and Tickets

Payment initialization, webhook processing, and ticket-related endpoints are documented in the interactive Swagger documentation.

**Full API documentation:**

https://event-ticket-api.onrender.com/api-docs

## Authentication and Administrator Roles

EventFlow uses JSON Web Tokens (JWT) to authenticate administrators.

After a successful login, the API returns an authentication token. Protected endpoints require the token in the request header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

### Super Admin

- Has administrator access.
- Can create additional administrators.
- Can manage events.

### Regular Admin

- Can log in.
- Can create, update, and delete events.
- Cannot create additional administrators.

The backend enforces these permissions through authentication and authorization middleware. Frontend restrictions are supplementary; backend authorization remains the primary security control.

### Initial Super Admin Setup

The first administrator is created through the initial setup endpoint:

```http
POST /api/v1/auth/setup
```

The request requires the `x-admin-setup-key` header and administrator details in the request body.

The first administrator created in a fresh database is assigned Super Admin privileges.

The setup key must be stored securely as an environment variable. It must never be exposed in frontend code or committed to GitHub.

After the initial setup, the Super Admin can create additional administrators through the protected administrator creation endpoint.

## Payment Workflow

The payment process follows this sequence:

1. A customer selects an event.
2. The backend initializes a Paystack transaction.
3. The customer completes payment through Paystack.
4. Paystack sends a webhook notification to the backend.
5. The backend verifies the webhook signature using HMAC SHA512.
6. The payment reference and transaction are validated.
7. Idempotency protection prevents duplicate processing.
8. A ticket is created after successful payment verification.
9. A QR code is generated for the ticket.
10. The ticket is sent to the customer's email through Mailjet.

This approach ensures that ticket creation is based on verified payment notifications rather than relying only on the customer's browser redirect.

## Event Image Upload Workflow

Event images are uploaded using Multer and stored in Cloudinary.

The upload process includes:

1. Receive the image through a multipart/form-data request.
2. Validate the image type and file size.
3. Upload the image to Cloudinary.
4. Save the Cloudinary image URL and public ID with the event.
5. When an image is replaced, remove the old Cloudinary image after the database update succeeds.
6. Clean up newly uploaded images if the database operation fails.

## Security Implementation

Security is considered throughout the application.

- **JWT:** Protects administrator-only endpoints.
- **bcrypt:** Hashes administrator passwords.
- **Role-based authorization:** Separates Super Admin permissions from regular administrator permissions.
- **Joi:** Validates incoming request data.
- **Helmet:** Adds security-related HTTP headers.
- **HPP:** Helps prevent HTTP parameter pollution.
- **Rate limiting:** Helps reduce abusive requests.
- **CORS:** Controls permitted cross-origin requests.
- **Webhook verification:** Validates Paystack webhook signatures.
- **Idempotency:** Helps prevent duplicate payment processing and ticket creation.
- **Environment variables:** Keeps sensitive configuration outside the source code.

## Logging and Monitoring

The application uses:

- **Winston** for structured application logging.
- **Morgan** for HTTP request logging.
- **Prometheus** for application metrics.

The metrics endpoint is:

```http
GET /metrics
```

## Automated Testing

The project uses Jest and Supertest to test API functionality.

The latest recorded test run completed successfully:

```text
Test Suites: 4 passed, 4 total
Tests:       38 passed, 38 total
Snapshots:   0 total
```

Run the test suite using:

```bash
npm test
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/afeezakinsola/eventflow-api.git
```

### 2. Navigate into the Project

```bash
cd eventflow-api
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root.

Add the environment variables required by your project:

```env
PORT=5000
NODE_ENV=development

MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
ADMIN_SETUP_KEY=your_secure_setup_key

PAYSTACK_SECRET_KEY=your_paystack_secret_key

MAILJET_API_KEY=your_mail_jet_api_key

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Use the exact environment variable names expected by your configuration files. Never commit your real `.env` file or publish secret values.

### 5. Start the Development Server

```bash
npm run dev
```

The API should be available at:

```text
http://localhost:5000
```

### 6. Open Swagger Documentation

```text
http://localhost:5000/api-docs
```

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm test` | Run automated tests |

Check `package.json` for the complete list of available scripts.

## Deployment

The EventFlow API backend is deployed on Render.

**Live API:**

https://event-ticket-api.onrender.com

**Swagger Documentation:**

https://event-ticket-api.onrender.com/api-docs

Production environment variables should be configured through the hosting provider's environment settings rather than committed to the repository.

## Future Improvements

Potential improvements include:

- Dedicated ticket verification and check-in dashboard.
- Ticket scanning and validation interface.
- More detailed sales and revenue analytics.
- Event attendance reporting.
- Automated payment reconciliation.
- Enhanced administrator activity auditing.
- Improved deployment monitoring.

## Author

**Akinsola Afeez**

Computer Science Graduate | Backend Developer

- GitHub: [afeezakinsola](https://github.com/afeezakinsola)

## License

This project is available for learning and portfolio demonstration.