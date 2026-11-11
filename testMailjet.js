require("dotenv").config();

const Mailjet = require("node-mailjet");

const mailjet = new Mailjet({
  apiKey: process.env.MAILJET_API_KEY,
  apiSecret: process.env.MAILJET_SECRET_KEY,
});

async function testMailjet() {
  try {
    const response = await mailjet
      .post("send", { version: "v3.1" })
      .request({
        Messages: [
          {
            From: {
              Email: process.env.MAILJET_SENDER_EMAIL,
              Name: process.env.MAILJET_SENDER_NAME,
            },
            To: [
              {
                Email: "akinsolaolatunjiafeez@gmail.com",
              },
            ],
            Subject: "Mailjet Delivery Test",
            TextPart:
              "Hello! This is a test email from my Node.js event ticket application using Mailjet.",
          },
        ],
      });

    console.log("Mailjet test successful!");
    console.log("Response:", response.body);
  } catch (error) {
    console.error("Mailjet test failed!");

    if (error.response?.body) {
      console.error("Mailjet error:", error.response.body);
    } else {
      console.error("Error:", error.message);
    }
  }
}

testMailjet();