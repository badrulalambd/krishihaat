import mongoose from "mongoose";
import Batch from "./batch.model.js";
import Crop from "../crop/crop.model.js";

const ALLOWED_CATEGORIES = new Set([
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
]);

const ALLOWED_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  "price-low": { pricePerKg: 1, createdAt: -1 },
  "price-high": { pricePerKg: -1, createdAt: -1 },
  "harvest-date": { harvestDate: 1, createdAt: -1 },
};

const ALLOWED_STATUSES = new Set(["open", "dispatched", "delivered", "cancelled"]);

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

async function getOperatorForListing(operatorId) {
  assertValidObjectId(operatorId, "Invalid authenticated identity", 401);

  const operatorObjectId = toObjectId(operatorId);
  const usersCollection = mongoose.connection.db.collection("users");
  const operator = await usersCollection.findOne(
    { _id: operatorObjectId },
    { projection: { _id: 1, role: 1 } }
  );

  if (!operator) {
    throw createServiceError("Authenticated operator was not found", 401);
  }

  if (operator.role !== "operator") {
    throw createServiceError("Only operators can view operator batches", 403);
  }

  return operatorObjectId;
}

async function getActiveCrop(cropId) {
  assertValidObjectId(cropId, "Invalid crop ID", 400);

  const crop = await Crop.findById(cropId).lean();

  if (!crop || crop.isActive !== true) {
    throw createServiceError("Selected crop is unavailable", 400);
  }

  return crop;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePagination(query = {}) {
  const hasPage = query.page !== undefined && query.page !== "";
  const hasLimit = query.limit !== undefined && query.limit !== "";

  const page = hasPage ? Number(query.page) : 1;
  const limit = hasLimit ? Number(query.limit) : 10;

  if (!Number.isInteger(page) || page < 1) {
    throw createServiceError("Page must be a positive integer", 400);
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw createServiceError("Limit must be an integer between 1 and 100", 400);
  }

  return { page, limit, skip: (page - 1) * limit };
}

function parsePrice(value, fieldName) {
  if (value === undefined || value === "") {
    return undefined;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw createServiceError(`${fieldName} must be a non-negative number`, 400);
  }

  return parsed;
}

function buildPublicBatchFilter(query = {}) {
  const filter = {
    status: "open",
    $expr: { $gt: ["$availableKg", "$reservedKg"] },
  };

  if (query.cropId !== undefined && query.cropId !== "") {
    assertValidObjectId(query.cropId, "Invalid crop ID", 400);
    filter.cropId = toObjectId(query.cropId);
  }

  if (query.category !== undefined && query.category !== "") {
    if (typeof query.category !== "string" || !ALLOWED_CATEGORIES.has(query.category)) {
      throw createServiceError("Invalid category filter", 400);
    }

    filter.category = query.category;
  }

  if (query.district !== undefined && query.district !== "") {
    if (typeof query.district !== "string" || !query.district.trim()) {
      throw createServiceError("Invalid district filter", 400);
    }

    filter.district = { $regex: `^${escapeRegex(query.district.trim())}$`, $options: "i" };
  }

  const minPrice = parsePrice(query.minPrice, "Minimum price");
  const maxPrice = parsePrice(query.maxPrice, "Maximum price");

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw createServiceError("Minimum price cannot be greater than maximum price", 400);
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePerKg = {};
    if (minPrice !== undefined) {
      filter.pricePerKg.$gte = minPrice;
    }
    if (maxPrice !== undefined) {
      filter.pricePerKg.$lte = maxPrice;
    }
  }

  if (query.search !== undefined && query.search !== "") {
    if (typeof query.search !== "string") {
      throw createServiceError("Invalid search query", 400);
    }

    const trimmedSearch = query.search.trim();
    if (trimmedSearch) {
      const searchRegex = { $regex: escapeRegex(trimmedSearch), $options: "i" };
      filter.$or = [
        { title: searchRegex },
        { cropName: searchRegex },
        { district: searchRegex },
        { operatorName: searchRegex },
        { farmName: searchRegex },
      ];
    }
  }

  return filter;
}

function resolveSort(sort) {
  if (sort === undefined || sort === "") {
    return ALLOWED_SORTS.newest;
  }

  const sortOption = ALLOWED_SORTS[sort];
  if (!sortOption) {
    throw createServiceError("Invalid sort option", 400);
  }

  return sortOption;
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

export async function getBatches(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = buildPublicBatchFilter(query);
  const sort = resolveSort(query.sort);

  const [batches, totalCount] = await Promise.all([
    Batch.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Batch.countDocuments(filter),
  ]);

  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  return {
    batches,
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
  };
}

export async function getBatchById(batchId) {
  assertValidObjectId(batchId, "Invalid batch ID", 400);

  const batch = await Batch.findOne({
    _id: toObjectId(batchId),
    status: "open",
    $expr: { $gt: ["$availableKg", "$reservedKg"] },
  }).lean();

  if (!batch) {
    throw createServiceError("Batch not found", 404);
  }

  return batch;
}

function buildOperatorBatchFilter(operatorObjectId, query = {}) {
  const filter = {
    operatorId: operatorObjectId,
  };

  if (query.status !== undefined && query.status !== "") {
    if (typeof query.status !== "string" || !ALLOWED_STATUSES.has(query.status)) {
      throw createServiceError("Invalid status filter", 400);
    }

    filter.status = query.status;
  }

  if (query.cropId !== undefined && query.cropId !== "") {
    assertValidObjectId(query.cropId, "Invalid crop ID", 400);
    filter.cropId = toObjectId(query.cropId);
  }

  if (query.category !== undefined && query.category !== "") {
    if (typeof query.category !== "string" || !ALLOWED_CATEGORIES.has(query.category)) {
      throw createServiceError("Invalid category filter", 400);
    }

    filter.category = query.category;
  }

  if (query.search !== undefined && query.search !== "") {
    if (typeof query.search !== "string") {
      throw createServiceError("Invalid search query", 400);
    }

    const trimmedSearch = query.search.trim();
    if (trimmedSearch) {
      const searchRegex = { $regex: escapeRegex(trimmedSearch), $options: "i" };
      filter.$or = [
        { title: searchRegex },
        { cropName: searchRegex },
        { district: searchRegex },
        { farmName: searchRegex },
      ];
    }
  }

  return filter;
}

export async function getOperatorBatches(operatorId, query = {}) {
  const operatorObjectId = await getOperatorForListing(operatorId);
  const { page, limit, skip } = parsePagination(query);
  const filter = buildOperatorBatchFilter(operatorObjectId, query);
  const sort = resolveSort(query.sort);

  const [batches, totalCount] = await Promise.all([
    Batch.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Batch.countDocuments(filter),
  ]);

  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  return {
    batches,
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
  };
}
