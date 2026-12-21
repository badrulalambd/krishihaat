import mongoose from "mongoose";

const BATCH_CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
];

const BATCH_STATUSES = ["open", "dispatched", "delivered", "cancelled"];

const batchSchema = new mongoose.Schema(
  {
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crop",
      required: [true, "Crop is required"],
    },
    cropName: {
      type: String,
      required: [true, "Crop name is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: {
        values: BATCH_CATEGORIES,
        message: "Invalid category",
      },
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [150, "Title cannot exceed 150 characters"],
    },
    description: {
      type: String,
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
        message: "Image must be a valid URL",
      },
    },
    district: {
      type: String,
      required: [true, "District is required"],
      trim: true,
    },
    harvestDate: {
      type: Date,
      required: [true, "Harvest date is required"],
    },
    totalKg: {
      type: Number,
      required: [true, "Total quantity is required"],
      min: [0.1, "Total quantity must be at least 0.1 kg"],
    },
    availableKg: {
      type: Number,
      required: [true, "Available quantity is required"],
      min: [0, "Available quantity cannot be negative"],
      default: 0,
    },
    reservedKg: {
      type: Number,
      required: [true, "Reserved quantity is required"],
      min: [0, "Reserved quantity cannot be negative"],
      default: 0,
    },
    pricePerKg: {
      type: Number,
      required: [true, "Price per kg is required"],
      min: [0.01, "Price per kg must be at least 0.01"],
    },
    minOrderKg: {
      type: Number,
      required: [true, "Minimum order quantity is required"],
      min: [0.1, "Minimum order quantity must be at least 0.1 kg"],
    },
    deliveryCharge: {
      type: Number,
      required: [true, "Delivery charge is required"],
      min: [0, "Delivery charge cannot be negative"],
      default: 0,
    },
    status: {
      type: String,
      enum: {
        values: BATCH_STATUSES,
        message: "Invalid batch status",
      },
      default: "open",
    },
    fulfillmentRevision: {
      type: Number,
      required: true,
      min: [0, "Fulfillment revision cannot be negative"],
      default: 0,
    },
    operatorId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Operator is required"],
    },
    operatorName: {
      type: String,
      required: [true, "Operator name is required"],
      trim: true,
    },
    operatorEmail: {
      type: String,
      required: [true, "Operator email is required"],
      trim: true,
    },
    farmName: {
      type: String,
      required: [true, "Farm name is required"],
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

batchSchema.index({ status: 1, harvestDate: 1 });
batchSchema.index({ cropId: 1, status: 1 });
batchSchema.index({ district: 1, status: 1 });
batchSchema.index({ operatorId: 1, createdAt: -1 });

const Batch = mongoose.model("Batch", batchSchema, "batches");

export default Batch;
