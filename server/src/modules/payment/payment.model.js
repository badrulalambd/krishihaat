import mongoose from "mongoose";

const PAYMENT_STATUSES = ["creating", "checkout_created", "paid", "failed", "expired"];
const ACTIVE_CHECKOUT_STATUSES = ["creating", "checkout_created"];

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
      trim: true,
      required: [
        function stripeCheckoutSessionIdRequired() {
          return this.status !== "creating";
        },
        "Stripe checkout session ID is required",
      ],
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

// Unique when present. Partial filter allows multiple in-progress "creating" attempts
// across different orders without a Stripe session ID yet (one active attempt per order
// is enforced by the active-order index below). Existing documents already have this field.
// NOTE: index options changed from the previous non-partial unique index; existing deployments
// must reconcile the old stripeCheckoutSessionId_1 index before auto-indexing can apply this.
paymentSchema.index(
  { stripeCheckoutSessionId: 1 },
  {
    unique: true,
    partialFilterExpression: { stripeCheckoutSessionId: { $type: "string" } },
  }
);
paymentSchema.index({ stripePaymentIntentId: 1 }, { unique: true, sparse: true });
// One active checkout attempt per order (creating or checkout_created).
// NOTE: index options changed from the previous partial unique (checkout_created only).
// Existing deployments must reconcile the old orderId_1 partial-unique index.
paymentSchema.index(
  { orderId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ACTIVE_CHECKOUT_STATUSES } },
  }
);
paymentSchema.index({ orderId: 1, createdAt: -1 });
paymentSchema.index({ buyerId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema, "payments");

export default Payment;
