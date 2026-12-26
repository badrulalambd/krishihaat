import mongoose from "mongoose";
import Order from "../order/order.model.js";
import Payment from "../payment/payment.model.js";
import Batch from "../batch/batch.model.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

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

function parsePagination(query = {}) {
  const pageRaw = query.page === undefined ? DEFAULT_PAGE : query.page;
  const limitRaw = query.limit === undefined ? DEFAULT_LIMIT : query.limit;

  const page = typeof pageRaw === "number" ? pageRaw : Number(String(pageRaw).trim());
  const limit = typeof limitRaw === "number" ? limitRaw : Number(String(limitRaw).trim());

  if (!Number.isInteger(page) || page < 1) {
    throw createServiceError("Page must be a positive integer", 400);
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw createServiceError("Limit must be an integer between 1 and 100", 400);
  }

  return { page, limit, skip: (page - 1) * limit };
}

function parseIsVerifiedFilter(value) {
  if (value === undefined) {
    return undefined;
  }

  const normalized = String(value).trim().toLowerCase();
  if (normalized === "true") {
    return true;
  }
  if (normalized === "false") {
    return false;
  }

  throw createServiceError("Invalid isVerified filter", 400);
}

const USER_FILTERS = new Set(["all", "users", "operators", "waiting", "admins"]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseUserFilter(value) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return "all";
  }
  const normalized = String(value).trim().toLowerCase();
  if (!USER_FILTERS.has(normalized)) {
    throw createServiceError("Invalid filter", 400);
  }
  return normalized;
}

function buildUserSearchMatch(search) {
  if (search === undefined || search === null) return {};
  const trimmed = String(search).trim();
  if (!trimmed) return {};
  if (trimmed.length > 100) {
    throw createServiceError("Search query is too long", 400);
  }
  const regex = { $regex: escapeRegex(trimmed), $options: "i" };
  return { $or: [{ name: regex }, { email: regex }] };
}

function buildUserFilterMatch(filter) {
  switch (filter) {
    case "users":
      return { role: "user" };
    case "operators":
      return { role: "operator" };
    case "waiting":
      return { role: "operator", isVerified: { $ne: true } };
    case "admins":
      return { role: "admin" };
    case "all":
    default:
      return {};
  }
}

function toSafeAdminUser(user) {
  const role = typeof user.role === "string" ? user.role : "user";
  return {
    id: user._id.toString(),
    name: typeof user.name === "string" && user.name.trim() ? user.name : "Unnamed user",
    email: typeof user.email === "string" ? user.email : "",
    image: typeof user.image === "string" && user.image.trim() ? user.image : null,
    role,
    district: typeof user.district === "string" && user.district.trim() ? user.district : null,
    farmName: typeof user.farmName === "string" && user.farmName.trim() ? user.farmName : null,
    isVerified: user.isVerified === true,
    createdAt: user.createdAt ?? null,
  };
}

function toSafeOperatorProfile(user) {
  return {
    id: user._id.toString(),
    name: user.name ?? null,
    email: user.email ?? null,
    image: user.image ?? null,
    phone: user.phone ?? null,
    district: user.district ?? null,
    address: user.address ?? null,
    farmName: user.farmName ?? null,
    isVerified: user.isVerified === true,
    createdAt: user.createdAt ?? null,
  };
}

const SAFE_OPERATOR_PROJECTION = {
  _id: 1,
  name: 1,
  email: 1,
  image: 1,
  phone: 1,
  district: 1,
  address: 1,
  farmName: 1,
  isVerified: 1,
  createdAt: 1,
};

const SAFE_USER_PROJECTION = {
  _id: 1,
  name: 1,
  email: 1,
  image: 1,
  role: 1,
  district: 1,
  farmName: 1,
  isVerified: 1,
  createdAt: 1,
};

const TRANSACTION_FILTERS = new Set(["all", "valid", "failed", "cancelled"]);

const BATCH_STATUSES = new Set(["open", "dispatched", "delivered", "cancelled"]);

const SAFE_BATCH_PROJECTION = {
  _id: 1,
  title: 1,
  operatorName: 1,
  operatorEmail: 1,
  farmName: 1,
  cropName: 1,
  harvestDate: 1,
  totalKg: 1,
  availableKg: 1,
  reservedKg: 1,
  status: 1,
};

export async function listOperators(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const isVerified = parseIsVerifiedFilter(query.isVerified);

  const filter = { role: "operator" };
  if (isVerified !== undefined) {
    filter.isVerified = isVerified;
  }

  const usersCollection = mongoose.connection.db.collection("users");
  const [operators, totalCount] = await Promise.all([
    usersCollection
      .find(filter, { projection: SAFE_OPERATOR_PROJECTION })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    usersCollection.countDocuments(filter),
  ]);

  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  return {
    operators: operators.map(toSafeOperatorProfile),
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
  };
}

export async function listAdminUsers(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = parseUserFilter(query.filter);
  const searchMatch = buildUserSearchMatch(query.search);
  const filterMatch = buildUserFilterMatch(filter);

  const usersCollection = mongoose.connection.db.collection("users");
  const [result] = await usersCollection
    .aggregate([
      {
        $facet: {
          users: [
            { $match: searchMatch },
            { $match: filterMatch },
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: skip },
            { $limit: limit },
            { $project: SAFE_USER_PROJECTION },
          ],
          total: [
            { $match: searchMatch },
            { $match: filterMatch },
            { $count: "count" },
          ],
          counts: [
            {
              $group: {
                _id: null,
                all: { $sum: 1 },
                users: { $sum: { $cond: [{ $eq: ["$role", "user"] }, 1, 0] } },
                operators: { $sum: { $cond: [{ $eq: ["$role", "operator"] }, 1, 0] } },
                waitingVerification: {
                  $sum: {
                    $cond: [
                      { $and: [{ $eq: ["$role", "operator"] }, { $ne: ["$isVerified", true] }] },
                      1,
                      0,
                    ],
                  },
                },
                admins: { $sum: { $cond: [{ $eq: ["$role", "admin"] }, 1, 0] } },
              },
            },
          ],
        },
      },
    ])
    .toArray();

  const countsRow = result?.counts?.[0];
  const counts = {
    all: typeof countsRow?.all === "number" ? countsRow.all : 0,
    users: typeof countsRow?.users === "number" ? countsRow.users : 0,
    operators: typeof countsRow?.operators === "number" ? countsRow.operators : 0,
    waitingVerification:
      typeof countsRow?.waitingVerification === "number" ? countsRow.waitingVerification : 0,
    admins: typeof countsRow?.admins === "number" ? countsRow.admins : 0,
  };

  const totalCount = typeof result?.total?.[0]?.count === "number" ? result.total[0].count : 0;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);
  const users = Array.isArray(result?.users) ? result.users.map(toSafeAdminUser) : [];

  return {
    users,
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
    counts,
  };
}

function parseBatchStatusFilter(value) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return "all";
  }

  const normalized = String(value).trim().toLowerCase();
  if (normalized !== "all" && !BATCH_STATUSES.has(normalized)) {
    throw createServiceError("Invalid status filter", 400);
  }

  return normalized;
}

function buildBatchSearchMatch(search) {
  if (search === undefined || search === null) return {};
  const trimmed = String(search).trim();
  if (!trimmed) return {};
  if (trimmed.length > 100) {
    throw createServiceError("Search query is too long", 400);
  }
  const regex = { $regex: escapeRegex(trimmed), $options: "i" };
  return {
    $or: [{ title: regex }, { cropName: regex }, { operatorName: regex }, { farmName: regex }],
  };
}

function roundKg(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(value * 100) / 100
    : 0;
}

function toSafeAdminBatch(batch) {
  const totalKg = roundKg(batch.totalKg);
  const availableKg = roundKg(batch.availableKg);
  const reservedKg = roundKg(batch.reservedKg);
  // In the established inventory model, availableKg is unsold stock and reservedKg
  // is the portion of that stock held by unpaid orders (unreserved = available - reserved).
  // Paid orders decrement availableKg, matching the paid-only soldKg order aggregation
  // and updateBatch's soldKg = totalKg - availableKg. Unpaid reservations are not sold.
  const soldKg = Math.max(0, Math.round((totalKg - availableKg) * 100) / 100);

  return {
    id: batch._id.toString(),
    title: typeof batch.title === "string" ? batch.title : "",
    operatorName: typeof batch.operatorName === "string" ? batch.operatorName : "",
    operatorEmail: typeof batch.operatorEmail === "string" ? batch.operatorEmail : "",
    farmName: typeof batch.farmName === "string" ? batch.farmName : "",
    cropName: typeof batch.cropName === "string" ? batch.cropName : "",
    harvestDate: batch.harvestDate ?? null,
    totalKg,
    availableKg,
    reservedKg,
    soldKg,
    status: typeof batch.status === "string" ? batch.status : "open",
  };
}

export async function listAdminBatches(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const status = parseBatchStatusFilter(query.status);
  const searchMatch = buildBatchSearchMatch(query.search);
  const statusMatch = status === "all" ? {} : { status };

  const [result] = await Batch.aggregate([
    {
      $facet: {
        batches: [
          { $match: searchMatch },
          { $match: statusMatch },
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          { $project: SAFE_BATCH_PROJECTION },
        ],
        total: [{ $match: searchMatch }, { $match: statusMatch }, { $count: "count" }],
        counts: [
          {
            $group: {
              _id: null,
              all: { $sum: 1 },
              open: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
              dispatched: { $sum: { $cond: [{ $eq: ["$status", "dispatched"] }, 1, 0] } },
              cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
            },
          },
        ],
      },
    },
  ]);

  const countsRow = result?.counts?.[0];
  const counts = {
    all: typeof countsRow?.all === "number" ? countsRow.all : 0,
    open: typeof countsRow?.open === "number" ? countsRow.open : 0,
    dispatched: typeof countsRow?.dispatched === "number" ? countsRow.dispatched : 0,
    cancelled: typeof countsRow?.cancelled === "number" ? countsRow.cancelled : 0,
  };

  const totalCount = typeof result?.total?.[0]?.count === "number" ? result.total[0].count : 0;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);
  const batches = Array.isArray(result?.batches) ? result.batches.map(toSafeAdminBatch) : [];

  return {
    batches,
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
    counts,
  };
}

function parseTransactionFilter(value) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return "all";
  }
  const normalized = String(value).trim().toLowerCase();
  if (!TRANSACTION_FILTERS.has(normalized)) {
    throw createServiceError("Invalid status filter", 400);
  }
  return normalized;
}

function buildTransactionSearchMatch(search) {
  if (search === undefined || search === null) return {};
  const trimmed = String(search).trim();
  if (!trimmed) return {};
  if (trimmed.length > 100) {
    throw createServiceError("Search query is too long", 400);
  }
  const regex = { $regex: escapeRegex(trimmed), $options: "i" };
  return {
    $or: [
      { transactionReference: regex },
      { buyerEmail: regex },
      { operatorEmail: regex },
      { cropName: regex },
    ],
  };
}

function toSafeAdminTransaction(row) {
  return {
    id: row._id.toString(),
    transactionReference:
      typeof row.transactionReference === "string" ? row.transactionReference : "",
    buyerEmail: typeof row.buyerEmail === "string" ? row.buyerEmail : null,
    operatorEmail: typeof row.operatorEmail === "string" ? row.operatorEmail : null,
    cropName: typeof row.cropName === "string" ? row.cropName : null,
    amount: roundMoney(typeof row.amount === "number" && Number.isFinite(row.amount) ? row.amount : 0),
    currency: typeof row.currency === "string" && row.currency.trim() ? row.currency : "bdt",
    method: typeof row.method === "string" && row.method.trim() ? row.method : null,
    status: typeof row.transactionStatus === "string" ? row.transactionStatus : "pending",
    date: row.transactionDate ?? null,
  };
}

export async function listAdminTransactions(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = parseTransactionFilter(query.filter);
  const searchMatch = buildTransactionSearchMatch(query.search);
  const filterMatch = filter === "all" ? {} : { transactionStatus: filter };

  // Payment/Order lifecycle:
  // - Valid: payment.status === "paid" (matching Admin Overview's paid-payment revenue)
  // - Cancelled: payment.status === "expired" (expired Stripe checkout = cancelled attempt)
  //   or associated order.status === "cancelled" on a non-paid payment
  // - Failed: payment.status === "failed"
  // - Pending: incomplete checkout attempts (creating / checkout_created), visible under All only
  // Priority follows payment.service.js derivePaymentHistoryStatus: paid > cancelled > failed.
  const [result] = await Payment.aggregate([
    {
      $lookup: {
        from: "orders",
        localField: "orderId",
        foreignField: "_id",
        as: "order",
      },
    },
    { $unwind: { path: "$order", preserveNullAndEmptyArrays: true } },
    {
      $addFields: {
        transactionReference: {
          $concat: ["PAY-", { $toUpper: { $substrBytes: [{ $toString: "$_id" }, 16, 8] } }],
        },
        buyerEmail: "$order.buyerEmail",
        operatorEmail: "$order.operatorEmail",
        cropName: "$order.cropName",
        method: { $cond: [{ $eq: ["$provider", "stripe"] }, "Stripe", null] },
        transactionStatus: {
          $cond: [
            { $eq: ["$status", "paid"] },
            "valid",
            {
              $cond: [
                {
                  $or: [
                    { $eq: ["$status", "expired"] },
                    { $eq: ["$order.status", "cancelled"] },
                  ],
                },
                "cancelled",
                {
                  $cond: [{ $eq: ["$status", "failed"] }, "failed", "pending"],
                },
              ],
            },
          ],
        },
        transactionDate: {
          $switch: {
            branches: [
              {
                case: { $eq: ["$status", "paid"] },
                then: { $ifNull: ["$paidAt", "$createdAt"] },
              },
              {
                case: { $eq: ["$status", "expired"] },
                then: { $ifNull: ["$expiredAt", "$createdAt"] },
              },
              {
                case: { $eq: ["$status", "failed"] },
                then: { $ifNull: ["$failedAt", "$createdAt"] },
              },
            ],
            default: { $ifNull: ["$createdAt", "$order.updatedAt"] },
          },
        },
      },
    },
    {
      $facet: {
        transactions: [
          { $match: searchMatch },
          { $match: filterMatch },
          { $sort: { transactionDate: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 1,
              transactionReference: 1,
              buyerEmail: 1,
              operatorEmail: 1,
              cropName: 1,
              amount: 1,
              currency: 1,
              method: 1,
              transactionStatus: 1,
              transactionDate: 1,
            },
          },
        ],
        total: [{ $match: searchMatch }, { $match: filterMatch }, { $count: "count" }],
        summary: [
          {
            $group: {
              _id: null,
              all: { $sum: 1 },
              valid: { $sum: { $cond: [{ $eq: ["$transactionStatus", "valid"] }, 1, 0] } },
              failed: { $sum: { $cond: [{ $eq: ["$transactionStatus", "failed"] }, 1, 0] } },
              cancelled: { $sum: { $cond: [{ $eq: ["$transactionStatus", "cancelled"] }, 1, 0] } },
              totalValidRevenue: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "paid"] },
                    { $ifNull: ["$amount", 0] },
                    0,
                  ],
                },
              },
            },
          },
        ],
      },
    },
  ]);

  const summaryRow = result?.summary?.[0];
  const counts = {
    all: typeof summaryRow?.all === "number" ? summaryRow.all : 0,
    valid: typeof summaryRow?.valid === "number" ? summaryRow.valid : 0,
    failed: typeof summaryRow?.failed === "number" ? summaryRow.failed : 0,
    cancelled: typeof summaryRow?.cancelled === "number" ? summaryRow.cancelled : 0,
  };
  const totalCount = typeof result?.total?.[0]?.count === "number" ? result.total[0].count : 0;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);
  const transactions = Array.isArray(result?.transactions)
    ? result.transactions.map(toSafeAdminTransaction)
    : [];

  return {
    transactions,
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
    counts,
    summary: {
      totalValidRevenue: roundMoney(summaryRow?.totalValidRevenue ?? 0),
      totalTransactions: counts.all,
      failedOrCancelled: counts.failed + counts.cancelled,
    },
  };
}

export async function updateOperatorVerification(operatorId, isVerified) {
  assertValidObjectId(operatorId, "Invalid operator ID");

  if (typeof isVerified !== "boolean") {
    throw createServiceError("isVerified must be a boolean", 400);
  }

  const usersCollection = mongoose.connection.db.collection("users");
  const result = await usersCollection.findOneAndUpdate(
    { _id: toObjectId(operatorId), role: "operator" },
    { $set: { isVerified } },
    { returnDocument: "after", projection: SAFE_OPERATOR_PROJECTION }
  );

  const updatedUser = result?.value ?? result;
  if (!updatedUser || !updatedUser._id) {
    throw createServiceError("Operator not found", 404);
  }

  return toSafeOperatorProfile(updatedUser);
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
  const startMonthStart = new Date(
    Date.UTC(endMonthStart.getUTCFullYear(), endMonthStart.getUTCMonth() - 11, 1, 0, 0, 0, 0)
  );
  const months = [];

  for (let i = 0; i < 12; i += 1) {
    const date = new Date(
      Date.UTC(startMonthStart.getUTCFullYear(), startMonthStart.getUTCMonth() + i, 1, 0, 0, 0, 0)
    );
    months.push({
      key: getUtcMonthKey(date),
      month: getUtcMonthLabel(date),
      revenue: 0,
    });
  }

  return { startMonthStart, months };
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildTransactionReference(paymentId) {
  return `PAY-${String(paymentId).slice(-8).toUpperCase()}`;
}

const ORDER_STATUSES = ["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"];

export async function getAdminDashboardSummary() {
  const usersCollection = mongoose.connection.db.collection("users");
  const { startMonthStart, months } = buildLast12UtcMonths();

  const [
    totalUsers,
    totalOperators,
    verifiedOperators,
    pendingOperators,
    batchStatsRows,
    orderStatusRows,
    paidRevenueRows,
    monthlyRevenueRows,
    recentPaymentRows,
    recentUsers,
  ] = await Promise.all([
    usersCollection.countDocuments({}),
    usersCollection.countDocuments({ role: "operator" }),
    usersCollection.countDocuments({ role: "operator", isVerified: true }),
    usersCollection.countDocuments({ role: "operator", isVerified: { $ne: true } }),
    Batch.aggregate([
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
        },
      },
    ]),
    Order.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { status: "paid" } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: { $ifNull: ["$amount", 0] } },
          successfulPayments: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          status: "paid",
          $expr: {
            $gte: [{ $ifNull: ["$paidAt", "$createdAt"] }, startMonthStart],
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: { $ifNull: ["$paidAt", "$createdAt"] },
              timezone: "UTC",
            },
          },
          revenue: { $sum: { $ifNull: ["$amount", 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Payment.aggregate([
      { $sort: { createdAt: -1 } },
      { $limit: 8 },
      {
        $lookup: {
          from: "orders",
          localField: "orderId",
          foreignField: "_id",
          as: "order",
        },
      },
      { $unwind: { path: "$order", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          amount: 1,
          currency: 1,
          status: 1,
          createdAt: 1,
          paidAt: 1,
          buyerName: "$order.buyerName",
          buyerEmail: "$order.buyerEmail",
        },
      },
    ]),
    usersCollection
      .find(
        {},
        {
          projection: {
            _id: 1,
            name: 1,
            email: 1,
            role: 1,
            createdAt: 1,
          },
        }
      )
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray(),
  ]);

  const batchStats = batchStatsRows[0] || { totalBatches: 0, openBatches: 0 };
  const paidRevenue = paidRevenueRows[0] || { totalRevenue: 0, successfulPayments: 0 };

  const orderStatusCountMap = new Map();
  for (const row of orderStatusRows) {
    if (typeof row?._id === "string") {
      orderStatusCountMap.set(row._id, typeof row.count === "number" ? row.count : 0);
    }
  }

  const orderStatusDistribution = ORDER_STATUSES.map((status) => ({
    status,
    count: orderStatusCountMap.get(status) ?? 0,
  }));
  const totalOrders = orderStatusDistribution.reduce((sum, item) => sum + item.count, 0);

  const monthlyRevenueMap = new Map();
  for (const row of monthlyRevenueRows) {
    if (typeof row?._id === "string") {
      monthlyRevenueMap.set(row._id, roundMoney(typeof row.revenue === "number" ? row.revenue : 0));
    }
  }

  const monthlyRevenue = months.map((entry) => ({
    month: entry.month,
    revenue: monthlyRevenueMap.get(entry.key) ?? 0,
  }));

  return {
    totalUsers,
    totalOperators,
    pendingOperatorVerifications: pendingOperators,
    verifiedOperators,
    totalBatches: typeof batchStats.totalBatches === "number" ? batchStats.totalBatches : 0,
    openBatches: typeof batchStats.openBatches === "number" ? batchStats.openBatches : 0,
    totalOrders,
    totalSuccessfulPaymentRevenue: roundMoney(
      typeof paidRevenue.totalRevenue === "number" ? paidRevenue.totalRevenue : 0
    ),
    successfulPayments: typeof paidRevenue.successfulPayments === "number" ? paidRevenue.successfulPayments : 0,
    monthlyRevenue,
    orderStatusDistribution,
    recentTransactions: recentPaymentRows.map((payment) => ({
      id: payment._id.toString(),
      transactionReference: buildTransactionReference(payment._id),
      buyerName:
        typeof payment.buyerName === "string" && payment.buyerName.trim()
          ? payment.buyerName
          : "Unknown buyer",
      buyerEmail:
        typeof payment.buyerEmail === "string" && payment.buyerEmail.trim()
          ? payment.buyerEmail
          : null,
      amount: roundMoney(typeof payment.amount === "number" ? payment.amount : 0),
      currency: typeof payment.currency === "string" ? payment.currency : "bdt",
      status: typeof payment.status === "string" ? payment.status : "unknown",
      date: payment.paidAt ?? payment.createdAt ?? null,
    })),
    recentUsers: recentUsers.map((user) => ({
      id: user._id.toString(),
      name: typeof user.name === "string" && user.name.trim() ? user.name : "Unnamed user",
      email: typeof user.email === "string" ? user.email : null,
      role: typeof user.role === "string" ? user.role : "user",
      createdAt: user.createdAt ?? null,
    })),
  };
}
