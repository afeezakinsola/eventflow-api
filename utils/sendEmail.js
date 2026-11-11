
const Mailjet = require("node-mailjet");

const mailjet = new Mailjet({
  apiKey: process.env.MAILJET_API_KEY,
  apiSecret: process.env.MAILJET_SECRET_KEY,
});

const sendEmail = async (to, subject, html, qrImage) => {
  try {
    // Prepare the email
    const message = {
      From: {
        Email: process.env.MAILJET_SENDER_EMAIL,
        Name: process.env.MAILJET_SENDER_NAME || "Event Tickets",
      },
      To: [{ Email: to }],
      Subject: subject,
      HTMLPart: html,
    };

    // Attach the QR image if one was provided
    if (qrImage) {
      const base64Content = qrImage.replace(
        /^data:image\/[^;]+;base64,/i,
        ""
      );

      message.Attachments = [
        {
          ContentType: "image/png",
          Filename: "ticket.png",
          Base64Content: base64Content,
        },
      ];
    }

    const result = await mailjet
      .post("send", { version: "v3.1" })
      .request({
        Messages: [message],
      });

    const messageResult = result.body.Messages[0];

    console.log("✅ Email sent through Mailjet:", messageResult.Status);

    return result.body;
  } catch (error) {
    console.error("❌ Mailjet email error:");

    if (error.response?.body) {
      console.error(error.response.body);
    } else {
      console.error(error.message || error);
    }

    throw error;
  }
};

module.exports = sendEmail;
