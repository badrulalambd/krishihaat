import mongoose from "mongoose";

const PAYMENT_STATUSES = ["checkout_created", "paid", "failed", "expired"];

const paymentSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: [true, "Order is required"],
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Buyer is required"],
    },
    operatorId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Operator is required"],
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: [true, "Batch is required"],
    },
    provider: {
      type: String,
      enum: {
        values: ["stripe"],
        message: "Invalid payment provider",
      },
      default: "stripe",
    },
    currency: {
      type: String,
      required: [true, "Currency is required"],
      lowercase: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      validate: {
        validator(value) {
          return typeof value === "number" && Number.isFinite(value) && value > 0;
        },
        message: "Amount must be greater than 0",
      },
    },
    amountMinor: {
      type: Number,
      required: [true, "Minor amount is required"],
      min: [1, "Minor amount must be at least 1"],
      validate: {
        validator: Number.isInteger,
        message: "Minor amount must be an integer",
      },
    },
    status: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: "Invalid payment status",
      },
      required: [true, "Payment status is required"],
      default: "checkout_created",
    },
    stripeCheckoutSessionId: {
      type: String,
      required: [true, "Stripe checkout session ID is required"],
      trim: true,
    },
    stripePaymentIntentId: {
      type: String,
      trim: true,
    },
    paidAt: {
      type: Date,
    },
    failedAt: {
      type: Date,
    },
    expiredAt: {
      type: Date,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: [500, "Failure reason cannot exceed 500 characters"],
    },
  },
  {
    timestamps: true,
    strict: true,
  }
);

paymentSchema.index({ stripeCheckoutSessionId: 1 }, { unique: true });
paymentSchema.index({ stripePaymentIntentId: 1 }, { unique: true, sparse: true });
paymentSchema.index(
  { orderId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "checkout_created" },
  }
);
paymentSchema.index({ orderId: 1, createdAt: -1 });
paymentSchema.index({ buyerId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema, "payments");

export default Payment;
