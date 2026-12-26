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
