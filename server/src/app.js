
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import authRoutes from "./modules/auth/auth.route.js";
import cropRoutes from "./modules/crop/crop.route.js";
import orderRoutes from "./modules/order/order.route.js";
import batchRoutes from "./modules/batch/batch.route.js";
import paymentRoutes from "./modules/payment/payment.route.js";
import userRoutes from "./modules/user/user.route.js";
import adminRoutes from "./modules/admin/admin.route.js";
import chatRoutes from "./modules/chat/chat.route.js";
import { stripeWebhookController } from "./modules/payment/payment.webhook.controller.js";
import { CROP_UPLOAD_DIR } from "./modules/crop/crop-image.service.js";
import errorMiddleware from "./middlewares/error.middleware.js";

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

// Stripe webhook (must use raw body for signature verification; no auth)
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookController
);

// Request parsing (larger limit supports base64 crop image uploads)
app.use(express.json({ limit: "6mb" }));
app.use(express.urlencoded({ extended: true }));

// Locally uploaded crop images (filename is server-generated UUID)
app.use(
  "/uploads/crops",
  express.static(CROP_UPLOAD_DIR, {
    crossOriginResourcePolicy: { policy: "cross-origin" },
    maxAge: "7d",
    index: false,
  })
);

// HTTP request logging
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "KrishiHaat API is running",
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Crop routes
app.use("/api/crops", cropRoutes);

// Order routes
app.use("/api/orders", orderRoutes);

// Batch routes
app.use("/api/batches", batchRoutes);

// Payment routes
app.use("/api/payments", paymentRoutes);

// User routes
app.use("/api/users", userRoutes);

// Admin routes
app.use("/api/admin", adminRoutes);

// AI Assistant routes
app.use("/api/chat", chatRoutes);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// Centralized error handler (must be registered after routes and 404 handler)
app.use(errorMiddleware);

export default app;
