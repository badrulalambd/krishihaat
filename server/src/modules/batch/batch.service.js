import mongoose from "mongoose";
import Batch from "./batch.model.js";
import Crop from "../crop/crop.model.js";

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertValidObjectId(value, message, statusCode = 400) {
  if (!mongoose.isValidObjectId(value)) {
    throw createServiceError(message, statusCode);
  }
}

function parseFutureHarvestDate(value) {
  const harvestDate = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(harvestDate.getTime())) {
    throw createServiceError("Harvest date must be a valid date", 400);
  }

  if (harvestDate.getTime() <= Date.now()) {
    throw createServiceError("Harvest date must be a future date", 400);
  }

  return harvestDate;
}

function toObjectId(value) {
  return new mongoose.Types.ObjectId(value);
}

async function getVerifiedOperator(operatorId) {
  assertValidObjectId(operatorId, "Invalid authenticated identity", 401);

  const operatorObjectId = toObjectId(operatorId);
  const usersCollection = mongoose.connection.db.collection("users");
  const operator = await usersCollection.findOne(
    { _id: operatorObjectId },
    {
      projection: {
        _id: 1,
        name: 1,
        email: 1,
        farmName: 1,
        role: 1,
        isVerified: 1,
      },
    }
  );

  if (!operator) {
    throw createServiceError("Authenticated operator was not found", 401);
  }

  if (operator.role !== "operator" || operator.isVerified !== true) {
    throw createServiceError("Only verified operators can create batches", 403);
  }

  if (
    typeof operator.name !== "string" ||
    !operator.name.trim() ||
    typeof operator.email !== "string" ||
    !operator.email.trim() ||
    typeof operator.farmName !== "string" ||
    !operator.farmName.trim()
  ) {
    throw createServiceError("Operator profile is incomplete for batch creation", 400);
  }

  return {
    operatorId: operator._id,
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
  };
}

async function getActiveCrop(cropId) {
  assertValidObjectId(cropId, "Invalid crop ID", 400);

  const crop = await Crop.findById(cropId).lean();

  if (!crop || crop.isActive !== true) {
    throw createServiceError("Selected crop is unavailable", 400);
  }

  return crop;
}

export async function createBatch(operatorId, data = {}) {
  const operator = await getVerifiedOperator(operatorId);
  const crop = await getActiveCrop(data.cropId);
  const harvestDate = parseFutureHarvestDate(data.harvestDate);

  const batch = await Batch.create({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: data.title,
    description: data.description,
    image: data.image,
    district: data.district,
    harvestDate,
    totalKg: data.totalKg,
    availableKg: data.totalKg,
    reservedKg: 0,
    pricePerKg: data.pricePerKg,
    minOrderKg: data.minOrderKg,
    deliveryCharge: data.deliveryCharge,
    status: "open",
    operatorId: operator.operatorId,
    operatorName: operator.operatorName,
    operatorEmail: operator.operatorEmail,
    farmName: operator.farmName,
  });

  return batch;
}
