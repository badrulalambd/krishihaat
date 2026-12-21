import mongoose from "mongoose";
import Batch from "../batch/batch.model.js";
import Order from "./order.model.js";

const ALLOWED_ORDER_FIELDS = new Set([
  "batchId",
  "quantityKg",
  "buyerPhone",
  "deliveryAddress",
  "deliveryDistrict",
]);

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertValidObjectId(value, message) {
  if (!mongoose.isValidObjectId(value)) {
    throw createServiceError(message, 400);
  }
}

function toObjectId(value) {
  return new mongoose.Types.ObjectId(value);
}

function parseFinitePositiveNumber(value, fieldName) {
  const errorMessage = `${fieldName} must be a positive number`;
  let parsed;

  if (typeof value === "number") {
    parsed = value;
  } else if (typeof value === "string") {
    const trimmedValue = value.trim();
    if (!trimmedValue) {
      throw createServiceError(errorMessage, 400);
    }
    parsed = Number(trimmedValue);
  } else {
    throw createServiceError(errorMessage, 400);
  }

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw createServiceError(errorMessage, 400);
  }

  return parsed;
}

function assertNonEmptyString(value, fieldName) {
  if (typeof value !== "string" || !value.trim()) {
    throw createServiceError(`${fieldName} is required`, 400);
  }

  return value.trim();
}

function assertBuyer(buyer) {
  if (!buyer) {
    throw createServiceError("Buyer not found", 404);
  }

  if (buyer.role !== "user") {
    throw createServiceError("Only buyers can place orders", 403);
  }

  return {
    buyerName: assertNonEmptyString(buyer.name, "Buyer name"),
    buyerEmail: assertNonEmptyString(buyer.email, "Buyer email").toLowerCase(),
  };
}

function assertBatchIsAvailable(batch, quantityKg) {
  if (!batch) {
    throw createServiceError("Batch not found", 404);
  }

  if (batch.status !== "open") {
    throw createServiceError("Batch is no longer available", 409);
  }

  const harvestDate = new Date(batch.harvestDate);
  if (Number.isNaN(harvestDate.getTime()) || harvestDate.getTime() <= Date.now()) {
    throw createServiceError("Batch harvest date has passed", 409);
  }

  if (quantityKg < batch.minOrderKg) {
    throw createServiceError("Quantity is below the batch minimum order", 400);
  }

  const unreservedKg = batch.availableKg - batch.reservedKg;
  if (!Number.isFinite(unreservedKg) || unreservedKg < quantityKg) {
    throw createServiceError("Insufficient stock for this batch", 409);
  }
}

function roundAmount(value) {
  return Math.round(value * 100) / 100;
}

export async function createOrder(buyerId, data = {}) {
  assertValidObjectId(buyerId, "Invalid buyer ID");

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createServiceError("Order data must be an object", 400);
  }

  const unsupportedFields = Object.keys(data).filter((field) => !ALLOWED_ORDER_FIELDS.has(field));
  if (unsupportedFields.length > 0) {
    throw createServiceError("Unsupported order field(s) supplied", 400);
  }

  assertValidObjectId(data.batchId, "Invalid batch ID");

  const quantityKg = parseFinitePositiveNumber(data.quantityKg, "Quantity");
  const buyerPhone = assertNonEmptyString(data.buyerPhone, "Buyer phone");
  const deliveryAddress = assertNonEmptyString(data.deliveryAddress, "Delivery address");
  const deliveryDistrict = assertNonEmptyString(data.deliveryDistrict, "Delivery district");

  let session;

  try {
    session = await mongoose.startSession();

    return await session.withTransaction(async () => {
      const buyerObjectId = toObjectId(buyerId);
      const batchObjectId = toObjectId(data.batchId);

      const usersCollection = mongoose.connection.db.collection("users");
      const buyer = await usersCollection.findOne(
        { _id: buyerObjectId },
        {
          projection: { _id: 1, name: 1, email: 1, role: 1 },
          session,
        }
      );
      const buyerSnapshot = assertBuyer(buyer);

      const batch = await Batch.findOne({ _id: batchObjectId }).session(session).lean();
      assertBatchIsAvailable(batch, quantityKg);

      const reservation = await Batch.updateOne(
        {
          _id: batchObjectId,
          status: "open",
          $expr: {
            $gte: [{ $subtract: ["$availableKg", "$reservedKg"] }, quantityKg],
          },
        },
        { $inc: { reservedKg: quantityKg } },
        { session }
      );

      if (reservation.modifiedCount !== 1) {
        throw createServiceError(
          "Insufficient stock or batch is no longer available",
          409
        );
      }

      const pricePerKg = batch.pricePerKg;
      const deliveryCharge = batch.deliveryCharge ?? 0;
      const totalAmount = roundAmount(quantityKg * pricePerKg + deliveryCharge);

      const [order] = await Order.create(
        [
          {
            batchId: batch._id,
            buyerId: buyerObjectId,
            operatorId: batch.operatorId,
            batchTitle: batch.title,
            cropName: batch.cropName,
            image: batch.image,
            harvestDate: batch.harvestDate,
            operatorEmail: batch.operatorEmail,
            farmName: batch.farmName,
            buyerName: buyerSnapshot.buyerName,
            buyerEmail: buyerSnapshot.buyerEmail,
            buyerPhone,
            deliveryAddress,
            deliveryDistrict,
            quantityKg,
            pricePerKg,
            deliveryCharge,
            totalAmount,
            status: "pending",
            paymentStatus: "unpaid",
          },
        ],
        { session }
      );

      return order;
    });
  } catch (error) {
    if (error && Number.isInteger(error.statusCode)) {
      throw error;
    }

    throw createServiceError("Order could not be created", 500);
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch {
        // Preserve the primary operation result/error.
      }
    }
  }
}
