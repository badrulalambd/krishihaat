import mongoose from "mongoose";

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
];

const PAYMENT_STATUSES = ["unpaid", "paid", "refund_pending"];

const orderSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: [true, "Batch is required"],
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Buyer is required"],
    },
    operatorId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Operator is required"],
    },

    batchTitle: {
      type: String,
      required: [true, "Batch title is required"],
      trim: true,
    },
    cropName: {
      type: String,
      required: [true, "Crop name is required"],
      trim: true,
    },
    image: {
      type: String,
      required: [true, "Image is required"],
      trim: true,
      validate: {
        validator(value) {
          try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "Image must be a valid HTTP/HTTPS URL",
      },
    },
    harvestDate: {
      type: Date,
      required: [true, "Harvest date is required"],
    },

    operatorEmail: {
      type: String,
      required: [true, "Operator email is required"],
      trim: true,
      lowercase: true,
    },
    farmName: {
      type: String,
      required: [true, "Farm name is required"],
      trim: true,
    },

    buyerName: {
      type: String,
      required: [true, "Buyer name is required"],
      trim: true,
    },
    buyerEmail: {
      type: String,
      required: [true, "Buyer email is required"],
      trim: true,
      lowercase: true,
    },
    buyerPhone: {
      type: String,
      required: [true, "Buyer phone is required"],
      trim: true,
    },

    deliveryAddress: {
      type: String,
      required: [true, "Delivery address is required"],
      trim: true,
    },
    deliveryDistrict: {
      type: String,
      required: [true, "Delivery district is required"],
      trim: true,
    },

    quantityKg: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [0.1, "Quantity must be at least 0.1 kg"],
    },
    pricePerKg: {
      type: Number,
      required: [true, "Price per kg is required"],
      min: [0.01, "Price per kg must be at least 0.01"],
    },
    deliveryCharge: {
      type: Number,
      required: [true, "Delivery charge is required"],
      min: [0, "Delivery charge cannot be negative"],
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
      min: [0.01, "Total amount must be at least 0.01"],
    },

    status: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: "Invalid order status",
      },
      required: [true, "Order status is required"],
      default: "pending",
    },
    paymentStatus: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: "Invalid payment status",
      },
      required: [true, "Payment status is required"],
      default: "unpaid",
    },
  },
  {
    timestamps: true,
    strict: true,
  }
);

orderSchema.index({ batchId: 1, status: 1 });
orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ operatorId: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema, "orders");

export default Order;
