
import "dotenv/config";

const { default: app } = await import("./app.js");
const { default: connectDatabase } = await import("./config/database.js");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDatabase();

    const { default: Payment } = await import("./modules/payment/payment.model.js");
    await Payment.init();
    const { default: PaymentEvent } = await import("./modules/payment/paymentEvent.model.js");
    await PaymentEvent.init();

    app.listen(PORT, () => {
      console.log(`KrishiHaat API running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
