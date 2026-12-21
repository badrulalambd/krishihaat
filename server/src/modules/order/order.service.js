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

const ALLOWED_ORDER_STATUSES = new Set([
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
]);

const ALLOWED_PAYMENT_STATUSES = new Set(["unpaid", "paid", "refund_pending"]);

const ALLOWED_ORDER_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  "amount-low": { totalAmount: 1, createdAt: -1 },
  "amount-high": { totalAmount: -1, createdAt: -1 },
  "quantity-low": { quantityKg: 1, createdAt: -1 },
  "quantity-high": { quantityKg: -1, createdAt: -1 },
};

const FORBIDDEN_QUERY_IDENTITY_FIELDS = new Set(["buyerId", "operatorId"]);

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

function normalizeOrderQuery(query) {
  if (!query || typeof query !== "object" || Array.isArray(query)) {
    throw createServiceError("Query must be an object", 400);
  }

  const identityFields = Object.keys(query).filter((field) =>
    FORBIDDEN_QUERY_IDENTITY_FIELDS.has(field)
  );
  if (identityFields.length > 0) {
    throw createServiceError("Identity fields cannot be supplied in query parameters", 400);
  }

  return query;
}

function parsePaginationValue(value, fieldName, defaultValue, max) {
  if (value === undefined) {
    return defaultValue;
  }

  const errorMessage =
    fieldName === "Page"
      ? "Page must be a positive integer"
      : "Limit must be an integer between 1 and 100";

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

  if (!Number.isInteger(parsed) || parsed < 1 || (max !== undefined && parsed > max)) {
    throw createServiceError(errorMessage, 400);
  }

  return parsed;
}

function parsePagination(query = {}) {
  const page = parsePaginationValue(query.page, "Page", 1);
  const limit = parsePaginationValue(query.limit, "Limit", 10, 100);

  return { page, limit, skip: (page - 1) * limit };
}

function parseEnumFilter(value, allowedValues, fieldName) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || !allowedValues.has(value)) {
    throw createServiceError(`Invalid ${fieldName} filter`, 400);
  }

  return value;
}

function buildOwnedOrderFilter(identityField, identityObjectId, query = {}) {
  const filter = { [identityField]: identityObjectId };

  const status = parseEnumFilter(query.status, ALLOWED_ORDER_STATUSES, "status");
  if (status !== undefined) {
    filter.status = status;
  }

  const paymentStatus = parseEnumFilter(
    query.paymentStatus,
    ALLOWED_PAYMENT_STATUSES,
    "paymentStatus"
  );
  if (paymentStatus !== undefined) {
    filter.paymentStatus = paymentStatus;
  }

  return filter;
}

function resolveOrderSort(sort) {
  if (sort === undefined) {
    return ALLOWED_ORDER_SORTS.newest;
  }

  if (typeof sort !== "string" || !Object.hasOwn(ALLOWED_ORDER_SORTS, sort)) {
    throw createServiceError("Invalid sort option", 400);
  }

  return ALLOWED_ORDER_SORTS[sort];
}

async function listOwnedOrders(identityField, identityValue, query) {
  const identityErrorMessage =
    identityField === "buyerId" ? "Invalid buyer ID" : "Invalid operator ID";
  assertValidObjectId(identityValue, identityErrorMessage);

  const normalizedQuery = normalizeOrderQuery(query);
  const identityObjectId = toObjectId(identityValue);
  const { page, limit, skip } = parsePagination(normalizedQuery);
  const filter = buildOwnedOrderFilter(identityField, identityObjectId, normalizedQuery);
  const sort = resolveOrderSort(normalizedQuery.sort);

  const [orders, totalCount] = await Promise.all([
    Order.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);

  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  return {
    orders,
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
  };
}

async function getOwnedOrderById(identityField, identityValue, orderId) {
  const identityErrorMessage =
    identityField === "buyerId" ? "Invalid buyer ID" : "Invalid operator ID";
  assertValidObjectId(identityValue, identityErrorMessage);
  assertValidObjectId(orderId, "Invalid order ID");

  const order = await Order.findOne({
    _id: toObjectId(orderId),
    [identityField]: toObjectId(identityValue),
  }).lean();

  if (!order) {
    throw createServiceError("Order not found", 404);
  }

  return order;
}

export async function getBuyerOrders(buyerId, query = {}) {
  return listOwnedOrders("buyerId", buyerId, query);
}

export async function getBuyerOrderById(buyerId, orderId) {
  return getOwnedOrderById("buyerId", buyerId, orderId);
}

export async function getOperatorOrders(operatorId, query = {}) {
  return listOwnedOrders("operatorId", operatorId, query);
}

export async function getOperatorOrderById(operatorId, orderId) {
  return getOwnedOrderById("operatorId", operatorId, orderId);
}

export async function updateOperatorOrderStatus(operatorId, orderId, nextStatus) {
  assertValidObjectId(operatorId, "Invalid operator ID");
  assertValidObjectId(orderId, "Invalid order ID");

  if (nextStatus !== "dispatched" && nextStatus !== "delivered") {
    throw createServiceError("Invalid order status transition", 400);
  }

  let session;

  try {
    session = await mongoose.startSession();

    return await session.withTransaction(async () => {
      const operatorObjectId = toObjectId(operatorId);
      const orderObjectId = toObjectId(orderId);

      const order = await Order.findOne({
        _id: orderObjectId,
        operatorId: operatorObjectId,
      })
        .session(session)
        .lean();

      if (!order) {
        throw createServiceError("Order not found", 404);
      }

      const batch = await Batch.findOne({ _id: order.batchId }).session(session).lean();

      if (!batch) {
        throw createServiceError("Batch not found", 404);
      }

      if (batch.status === "cancelled") {
        throw createServiceError("Cannot update order status for a cancelled batch", 409);
      }

      if (batch.status === "delivered") {
        throw createServiceError("Fulfillment is already completed for this batch", 409);
      }

      if (nextStatus === "dispatched") {
        if (order.status !== "confirmed") {
          throw createServiceError("Only confirmed orders can be dispatched", 409);
        }

        if (order.paymentStatus !== "paid") {
          throw createServiceError("Only paid orders can be dispatched", 409);
        }
      }

      if (nextStatus === "delivered") {
        if (order.status !== "dispatched") {
          throw createServiceError("Only dispatched orders can be delivered", 409);
        }
      }

      const batchRevisionUpdate = await Batch.updateOne(
        { _id: batch._id, status: { $ne: "cancelled" } },
        { $inc: { fulfillmentRevision: 1 } },
        { session }
      );

      if (batchRevisionUpdate.matchedCount !== 1) {
        throw createServiceError("Batch could not be updated for fulfillment", 409);
      }

      const orderFilter =
        nextStatus === "dispatched"
          ? {
              _id: orderObjectId,
              operatorId: operatorObjectId,
              status: "confirmed",
              paymentStatus: "paid",
            }
          : {
              _id: orderObjectId,
              operatorId: operatorObjectId,
              status: "dispatched",
            };

      const updatedOrder = await Order.findOneAndUpdate(
        orderFilter,
        { $set: { status: nextStatus } },
        { new: true, runValidators: true, session }
      ).lean();

      if (!updatedOrder) {
        throw createServiceError("Order status could not be updated due to a conflict", 409);
      }

      const activeOrders = await Order.find(
        {
          batchId: batch._id,
          status: { $nin: ["failed", "cancelled"] },
        },
        { status: 1 },
        { session }
      ).lean();

      if (activeOrders.length > 0) {
        const hasBlockingOrders = activeOrders.some(
          (activeOrder) =>
            activeOrder.status === "pending" || activeOrder.status === "confirmed"
        );

        if (!hasBlockingOrders) {
          const allDelivered = activeOrders.every(
            (activeOrder) => activeOrder.status === "delivered"
          );

          if (allDelivered) {
            if (batch.status === "open" || batch.status === "dispatched") {
              await Batch.updateOne(
                { _id: batch._id, status: batch.status },
                { $set: { status: "delivered" } },
                { session }
              );
            }
          } else if (batch.status === "open") {
            await Batch.updateOne(
              { _id: batch._id, status: "open" },
              { $set: { status: "dispatched" } },
              { session }
            );
          }
        }
      }

      return updatedOrder;
    });
  } catch (error) {
    if (error && Number.isInteger(error.statusCode)) {
      throw error;
    }

    throw createServiceError("Order status could not be updated", 500);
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
