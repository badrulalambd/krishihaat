import mongoose from "mongoose";

const PAYMENT_EVENT_STATUSES = ["processed", "ignored"];

const paymentEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: [true, "Stripe event ID is required"],
      trim: true,
    },
    eventType: {
      type: String,
      required: [true, "Stripe event type is required"],
      trim: true,
    },
    objectId: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: PAYMENT_EVENT_STATUSES,
        message: "Invalid payment event status",
      },
      required: [true, "Payment event status is required"],
    },
    processedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
);

paymentEventSchema.index({ eventId: 1 }, { unique: true });

const PaymentEvent =
  mongoose.models.PaymentEvent ||
  mongoose.model("PaymentEvent", paymentEventSchema, "payment_events");

export default PaymentEvent;
