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

  if (query.batchId !== undefined && query.batchId !== "") {
    assertValidObjectId(query.batchId, "Invalid batch ID");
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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseSearch(value) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw createServiceError("Invalid search query", 400);
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  if (trimmed.length > 100) {
    throw createServiceError("Search query is too long", 400);
  }

  return trimmed;
}

function buildOwnedOrderFilter(identityField, identityObjectId, query = {}) {
  const filter = { [identityField]: identityObjectId };

  if (query.batchId !== undefined && query.batchId !== "") {
    filter.batchId = toObjectId(query.batchId);
  }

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

  const search = parseSearch(query.search);
  if (search !== undefined) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ batchTitle: pattern }, { cropName: pattern }, { farmName: pattern }];
  }

  return filter;
}

function buildOwnedOrderCountsFilter(identityField, identityObjectId, query = {}) {
  const filter = { [identityField]: identityObjectId };

  if (query.batchId !== undefined && query.batchId !== "") {
    filter.batchId = toObjectId(query.batchId);
  }

  const paymentStatus = parseEnumFilter(
    query.paymentStatus,
    ALLOWED_PAYMENT_STATUSES,
    "paymentStatus"
  );
  if (paymentStatus !== undefined) {
    filter.paymentStatus = paymentStatus;
  }

  const search = parseSearch(query.search);
  if (search !== undefined) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ batchTitle: pattern }, { cropName: pattern }, { farmName: pattern }];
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
  const countsFilter = buildOwnedOrderCountsFilter(identityField, identityObjectId, normalizedQuery);
  const sort = resolveOrderSort(normalizedQuery.sort);

  const [orders, totalCount, statusGroups] = await Promise.all([
    Order.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
    Order.aggregate([
      { $match: countsFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  const counts = {
    all: 0,
    pending: 0,
    confirmed: 0,
    dispatched: 0,
    delivered: 0,
    cancelled: 0,
    failed: 0,
  };

  for (const group of statusGroups) {
    if (typeof group?._id === "string" && Object.hasOwn(counts, group._id)) {
      const value = typeof group.count === "number" ? group.count : 0;
      counts[group._id] = value;
      counts.all += value;
    }
  }

  return {
    orders,
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
    counts,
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

export async function getBuyerOrderSummary(buyerId) {
  assertValidObjectId(buyerId, "Invalid buyer ID");

  const buyerObjectId = toObjectId(buyerId);

  const [summary] = await Order.aggregate([
    { $match: { buyerId: buyerObjectId } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
        },
        completedOrders: {
          $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] },
        },
        totalAmountPaid: {
          $sum: {
            $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0],
          },
        },
      },
    },
  ]);

  return {
    totalOrders: summary?.totalOrders ?? 0,
    pendingOrders: summary?.pendingOrders ?? 0,
    completedOrders: summary?.completedOrders ?? 0,
    totalAmountPaid: roundAmount(summary?.totalAmountPaid ?? 0),
  };
}

export async function getOperatorOrders(operatorId, query = {}) {
  return listOwnedOrders("operatorId", operatorId, query);
}

export async function getOperatorOrderById(operatorId, orderId) {
  return getOwnedOrderById("operatorId", operatorId, orderId);
}

function sanitizeBatchForOperator(batch) {
  return {
    batchId: batch._id.toString(),
    title: batch.title ?? "",
    cropName: batch.cropName ?? "",
    category: batch.category ?? "",
    image: batch.image ?? "",
    harvestDate: batch.harvestDate ?? null,
    district: batch.district ?? "",
    totalKg: roundAmount(batch.totalKg ?? 0),
    availableKg: roundAmount(batch.availableKg ?? 0),
    reservedKg: roundAmount(batch.reservedKg ?? 0),
    pricePerKg: roundAmount(batch.pricePerKg ?? 0),
    status: batch.status ?? "open",
  };
}

export async function getOperatorBatchOrders(operatorId, batchId, query = {}) {
  assertValidObjectId(operatorId, "Invalid operator ID");
  assertValidObjectId(batchId, "Invalid batch ID");

  const operatorObjectId = toObjectId(operatorId);
  const batchObjectId = toObjectId(batchId);

  const batch = await Batch.findOne({
    _id: batchObjectId,
    operatorId: operatorObjectId,
  }).lean();

  if (!batch) {
    throw createServiceError("Batch not found", 404);
  }

  const [listed, statsRows] = await Promise.all([
    listOwnedOrders("operatorId", operatorId, { ...query, batchId }),
    Order.aggregate([
      { $match: { operatorId: operatorObjectId, batchId: batchObjectId } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          failedOrders: {
            $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] },
          },
          cancelledOrders: {
            $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
          },
          kgSold: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, { $ifNull: ["$quantityKg", 0] }, 0],
            },
          },
          revenue: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, { $ifNull: ["$totalAmount", 0] }, 0],
            },
          },
        },
      },
    ]),
  ]);

  const stats = statsRows[0] ?? {};

  return {
    batch: sanitizeBatchForOperator(batch),
    orders: listed.orders,
    pagination: listed.pagination,
    counts: listed.counts,
    stats: {
      totalOrders: stats.totalOrders ?? 0,
      failedOrders: stats.failedOrders ?? 0,
      cancelledOrders: stats.cancelledOrders ?? 0,
      kgSold: roundAmount(stats.kgSold ?? 0),
      revenue: roundAmount(stats.revenue ?? 0),
      totalKg: roundAmount(batch.totalKg ?? 0),
      availableKg: roundAmount(batch.availableKg ?? 0),
      reservedKg: roundAmount(batch.reservedKg ?? 0),
    },
  };
}

export async function transitionOperatorBatchFulfillment(operatorId, batchId, nextStatus) {
  assertValidObjectId(operatorId, "Invalid operator ID");
  assertValidObjectId(batchId, "Invalid batch ID");

  if (nextStatus !== "dispatched" && nextStatus !== "delivered") {
    throw createServiceError("Invalid batch status transition", 400);
  }

  const operatorObjectId = toObjectId(operatorId);
  const batchObjectId = toObjectId(batchId);
  let session;

  try {
    session = await mongoose.startSession();

    return await session.withTransaction(async () => {
      const batch = await Batch.findOne({
        _id: batchObjectId,
        operatorId: operatorObjectId,
      })
        .session(session)
        .lean();

      if (!batch) {
        throw createServiceError("Batch not found", 404);
      }

      const expectedBatchStatus = nextStatus === "dispatched" ? "open" : "dispatched";
      if (batch.status !== expectedBatchStatus) {
        throw createServiceError(
          nextStatus === "dispatched"
            ? "Only open batches can be marked as dispatched"
            : "Only dispatched batches can be marked as delivered",
          409
        );
      }

      const revisionBump = await Batch.updateOne(
        {
          _id: batchObjectId,
          operatorId: operatorObjectId,
          status: expectedBatchStatus,
          fulfillmentRevision: batch.fulfillmentRevision,
        },
        { $inc: { fulfillmentRevision: 1 } },
        { session }
      );

      if (revisionBump.matchedCount !== 1) {
        throw createServiceError("Batch changed while processing; please retry", 409);
      }

      const eligibleFilter =
        nextStatus === "dispatched"
          ? {
              batchId: batchObjectId,
              operatorId: operatorObjectId,
              status: "confirmed",
              paymentStatus: "paid",
            }
          : {
              batchId: batchObjectId,
              operatorId: operatorObjectId,
              status: "dispatched",
            };

      const eligibleOrders = await Order.find(eligibleFilter, { _id: 1 }, { session }).lean();
      if (eligibleOrders.length === 0) {
        throw createServiceError(
          nextStatus === "dispatched"
            ? "No eligible paid and confirmed orders to dispatch for this batch"
            : "No eligible dispatched orders to deliver for this batch",
          409
        );
      }

      const updatedOrders = await Order.updateMany(
        { ...eligibleFilter, _id: { $in: eligibleOrders.map((order) => order._id) } },
        { $set: { status: nextStatus } },
        { session }
      );

      if (updatedOrders.modifiedCount !== eligibleOrders.length) {
        throw createServiceError("Order status could not be updated due to a conflict", 409);
      }

      const activeOrders = await Order.find(
        {
          batchId: batchObjectId,
          status: { $nin: ["failed", "cancelled"] },
        },
        { status: 1 },
        { session }
      ).lean();

      if (nextStatus === "dispatched") {
        const hasBlockingOrders = activeOrders.some(
          (activeOrder) => activeOrder.status === "pending" || activeOrder.status === "confirmed"
        );
        if (hasBlockingOrders) {
          throw createServiceError(
            "This batch cannot be dispatched while pending or unconfirmed orders remain",
            409
          );
        }
      } else {
        const hasUndeliveredOrders = activeOrders.some(
          (activeOrder) => activeOrder.status !== "delivered"
        );
        if (hasUndeliveredOrders) {
          throw createServiceError(
            "This batch cannot be marked as delivered while some orders are not delivered",
            409
          );
        }
      }

      const updatedBatch = await Batch.findOneAndUpdate(
        {
          _id: batchObjectId,
          operatorId: operatorObjectId,
          status: expectedBatchStatus,
        },
        { $set: { status: nextStatus } },
        { new: true, runValidators: true, session }
      ).lean();

      if (!updatedBatch) {
        throw createServiceError("Batch status could not be updated due to a conflict", 409);
      }

      return {
        batch: sanitizeBatchForOperator(updatedBatch),
        processedOrders: updatedOrders.modifiedCount,
      };
    });
  } catch (error) {
    if (error && Number.isInteger(error.statusCode)) {
      throw error;
    }

    throw createServiceError("Batch fulfillment could not be updated", 500);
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

function getUtcMonthKey(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function getUtcMonthLabel(date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function buildLast12UtcMonths() {
  const now = new Date();
  const endMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  const startMonthStart = new Date(Date.UTC(endMonthStart.getUTCFullYear(), endMonthStart.getUTCMonth() - 11, 1, 0, 0, 0, 0));
  const months = [];

  for (let i = 0; i < 12; i += 1) {
    const date = new Date(Date.UTC(startMonthStart.getUTCFullYear(), startMonthStart.getUTCMonth() + i, 1, 0, 0, 0, 0));
    months.push({
      key: getUtcMonthKey(date),
      month: getUtcMonthLabel(date),
      revenue: 0,
    });
  }

  return { startMonthStart, months };
}

export async function getOperatorDashboardSummary(operatorId) {
  assertValidObjectId(operatorId, "Invalid operator ID");

  const operatorObjectId = toObjectId(operatorId);
  const { startMonthStart, months } = buildLast12UtcMonths();

  const [batchStatsRows, salesStatsRows, monthlyRevenueRows, revenueByCropRows, recentBatches] =
    await Promise.all([
      Batch.aggregate([
        { $match: { operatorId: operatorObjectId } },
        {
          $group: {
            _id: null,
            totalBatches: { $sum: 1 },
            openBatches: {
              $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] },
            },
            totalHarvestQuantity: { $sum: { $ifNull: ["$totalKg", 0] } },
            availableQuantity: { $sum: { $ifNull: ["$availableKg", 0] } },
            reservedQuantity: { $sum: { $ifNull: ["$reservedKg", 0] } },
          },
        },
      ]),
      Order.aggregate([
        { $match: { operatorId: operatorObjectId, paymentStatus: "paid" } },
        {
          $group: {
            _id: null,
            totalKgSold: { $sum: { $ifNull: ["$quantityKg", 0] } },
            totalRevenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
          },
        },
      ]),
      Order.aggregate([
        {
          $match: {
            operatorId: operatorObjectId,
            paymentStatus: "paid",
            createdAt: { $gte: startMonthStart },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: { date: "$createdAt", timezone: "UTC" } },
              month: { $month: { date: "$createdAt", timezone: "UTC" } },
            },
            revenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
      Order.aggregate([
        { $match: { operatorId: operatorObjectId, paymentStatus: "paid" } },
        {
          $group: {
            _id: "$cropName",
            revenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
          },
        },
        { $sort: { revenue: -1, _id: 1 } },
        {
          $project: {
            _id: 0,
            cropName: { $ifNull: ["$_id", "Unknown"] },
            revenue: 1,
          },
        },
      ]),
      Batch.find({ operatorId: operatorObjectId })
        .sort({ createdAt: -1 })
        .limit(5)
        .select({
          _id: 1,
          title: 1,
          cropName: 1,
          image: 1,
          totalKg: 1,
          availableKg: 1,
          reservedKg: 1,
          pricePerKg: 1,
          harvestDate: 1,
          status: 1,
          createdAt: 1,
        })
        .lean(),
    ]);

  const batchStats = batchStatsRows[0] ?? {};
  const salesStats = salesStatsRows[0] ?? {};

  const monthlyRevenueMap = new Map();
  for (const row of monthlyRevenueRows) {
    const year = row?._id?.year;
    const month = row?._id?.month;
    if (typeof year === "number" && typeof month === "number") {
      const key = `${year}-${String(month).padStart(2, "0")}`;
      monthlyRevenueMap.set(key, roundAmount(typeof row.revenue === "number" ? row.revenue : 0));
    }
  }

  const monthlyRevenue = months.map((entry) => ({
    month: entry.month,
    revenue: monthlyRevenueMap.get(entry.key) ?? 0,
  }));

  return {
    totalBatches: batchStats.totalBatches ?? 0,
    openBatches: batchStats.openBatches ?? 0,
    totalKgSold: roundAmount(typeof salesStats.totalKgSold === "number" ? salesStats.totalKgSold : 0),
    totalRevenue: roundAmount(typeof salesStats.totalRevenue === "number" ? salesStats.totalRevenue : 0),
    totalHarvestQuantity: roundAmount(typeof batchStats.totalHarvestQuantity === "number" ? batchStats.totalHarvestQuantity : 0),
    availableQuantity: roundAmount(typeof batchStats.availableQuantity === "number" ? batchStats.availableQuantity : 0),
    reservedQuantity: roundAmount(typeof batchStats.reservedQuantity === "number" ? batchStats.reservedQuantity : 0),
    monthlyRevenue,
    revenueByCrop: revenueByCropRows.map((row) => ({
      cropName: typeof row.cropName === "string" ? row.cropName : "Unknown",
      revenue: roundAmount(typeof row.revenue === "number" ? row.revenue : 0),
    })),
    recentBatches: recentBatches.map((batch) => ({
      batchId: batch._id.toString(),
      title: batch.title ?? "",
      cropName: batch.cropName ?? "",
      image: batch.image ?? "",
      totalQuantity: typeof batch.totalKg === "number" ? batch.totalKg : 0,
      availableQuantity: typeof batch.availableKg === "number" ? batch.availableKg : 0,
      reservedQuantity: typeof batch.reservedKg === "number" ? batch.reservedKg : 0,
      pricePerKg: typeof batch.pricePerKg === "number" ? batch.pricePerKg : 0,
      harvestDate: batch.harvestDate ?? null,
      status: batch.status ?? "open",
      createdAt: batch.createdAt ?? null,
    })),
  };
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
