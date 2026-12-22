import mongoose from "mongoose";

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
