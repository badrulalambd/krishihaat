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

const EDITABLE_BATCH_FIELDS = new Set([
  "title",
  "description",
  "image",
  "district",
  "harvestDate",
  "totalKg",
  "pricePerKg",
  "minOrderKg",
  "deliveryCharge",
]);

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

function assertNonEmptyString(value, fieldName) {
  if (typeof value !== "string" || !value.trim()) {
    throw createServiceError(`${fieldName} is required`, 400);
  }

  return value.trim();
}

function assertOptionalTrimmedString(value, fieldName) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw createServiceError(`${fieldName} must be a string`, 400);
  }

  return value.trim();
}

function parseFiniteNumericInput(value, errorMessage) {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw createServiceError(errorMessage, 400);
    }

    return value;
  }

  if (typeof value === "string") {
    const trimmedValue = value.trim();
    if (!trimmedValue) {
      throw createServiceError(errorMessage, 400);
    }

    const parsed = Number(trimmedValue);
    if (!Number.isFinite(parsed)) {
      throw createServiceError(errorMessage, 400);
    }

    return parsed;
  }

  throw createServiceError(errorMessage, 400);
}

function assertFinitePositiveNumber(value, fieldName) {
  const errorMessage = `${fieldName} must be a positive number`;
  const parsed = parseFiniteNumericInput(value, errorMessage);

  if (parsed <= 0) {
    throw createServiceError(errorMessage, 400);
  }

  return parsed;
}

function assertFiniteNonNegativeNumber(value, fieldName) {
  const errorMessage = `${fieldName} must be a non-negative number`;
  const parsed = parseFiniteNumericInput(value, errorMessage);

  if (parsed < 0) {
    throw createServiceError(errorMessage, 400);
  }

  return parsed;
}

function assertValidImageUrl(value) {
  const image = assertNonEmptyString(value, "Image URL");

  try {
    const url = new URL(image);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Invalid protocol");
    }
  } catch {
    throw createServiceError("Image must be a valid HTTP/HTTPS URL", 400);
  }

  return image;
}

function assertFutureHarvestDate(value) {
  const harvestDate = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(harvestDate.getTime())) {
    throw createServiceError("Harvest date must be a valid date", 400);
  }

  if (harvestDate.getTime() <= Date.now()) {
    throw createServiceError("Harvest date must be a future date", 400);
  }

  return harvestDate;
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
  if (value === undefined) {
    return undefined;
  }

  const errorMessage = `${fieldName} must be a non-negative number`;
  const parsed = parseFiniteNumericInput(value, errorMessage);

  if (parsed < 0) {
    throw createServiceError(errorMessage, 400);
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

export async function getOperatorBatchById(operatorId, batchId) {
  const operatorObjectId = await getOperatorForListing(operatorId);
  assertValidObjectId(batchId, "Invalid batch ID", 400);

  const batch = await Batch.findOne({
    _id: toObjectId(batchId),
    operatorId: operatorObjectId,
  }).lean();

  if (!batch) {
    throw createServiceError("Batch not found", 404);
  }

  return batch;
}

export async function updateBatch(operatorId, batchId, data = {}) {
  const operatorObjectId = await getOperatorForListing(operatorId);
  assertValidObjectId(batchId, "Invalid batch ID", 400);

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createServiceError("Update data must be an object", 400);
  }

  const updates = Object.keys(data);
  if (updates.length === 0) {
    throw createServiceError("At least one editable field is required", 400);
  }

  const unsupportedFields = updates.filter((field) => !EDITABLE_BATCH_FIELDS.has(field));
  if (unsupportedFields.length > 0) {
    throw createServiceError("Unsupported or protected field(s) cannot be updated", 400);
  }

  const batchObjectId = toObjectId(batchId);
  const batch = await Batch.findOne({ _id: batchObjectId, operatorId: operatorObjectId }).lean();

  if (!batch) {
    throw createServiceError("Batch not found", 404);
  }

  if (batch.status !== "open") {
    throw createServiceError("Only open batches can be updated", 409);
  }

  const update = {};

  if (Object.hasOwn(data, "title")) {
    const title = assertNonEmptyString(data.title, "Title");
    if (title.length > 150) {
      throw createServiceError("Title cannot exceed 150 characters", 400);
    }
    update.title = title;
  }

  if (Object.hasOwn(data, "description")) {
    update.description = assertOptionalTrimmedString(data.description, "Description");
  }

  if (Object.hasOwn(data, "image")) {
    update.image = assertValidImageUrl(data.image);
  }

  if (Object.hasOwn(data, "district")) {
    update.district = assertNonEmptyString(data.district, "District");
  }

  if (Object.hasOwn(data, "harvestDate")) {
    update.harvestDate = assertFutureHarvestDate(data.harvestDate);
  }

  const finalTotalKg = Object.hasOwn(data, "totalKg")
    ? assertFinitePositiveNumber(data.totalKg, "Total quantity")
    : batch.totalKg;

  if (Object.hasOwn(data, "totalKg")) {
    const soldKg = batch.totalKg - batch.availableKg;
    const committedKg = soldKg + batch.reservedKg;

    if (finalTotalKg < committedKg) {
      throw createServiceError(
        "Total quantity cannot be less than sold and reserved quantity",
        400
      );
    }

    const newAvailableKg = finalTotalKg - soldKg;
    if (newAvailableKg < 0) {
      throw createServiceError("Available quantity cannot become negative", 400);
    }

    update.totalKg = finalTotalKg;
    update.availableKg = newAvailableKg;
  }

  if (Object.hasOwn(data, "pricePerKg")) {
    update.pricePerKg = assertFinitePositiveNumber(data.pricePerKg, "Price per kg");
  }

  if (Object.hasOwn(data, "minOrderKg")) {
    const minOrderKg = assertFinitePositiveNumber(data.minOrderKg, "Minimum order quantity");
    if (minOrderKg > finalTotalKg) {
      throw createServiceError("Minimum order quantity cannot exceed total quantity", 400);
    }
    update.minOrderKg = minOrderKg;
  } else if (Object.hasOwn(data, "totalKg") && batch.minOrderKg > finalTotalKg) {
    throw createServiceError("Minimum order quantity cannot exceed total quantity", 400);
  }

  if (Object.hasOwn(data, "deliveryCharge")) {
    update.deliveryCharge = assertFiniteNonNegativeNumber(data.deliveryCharge, "Delivery charge");
  }

  const updatedBatch = await Batch.findOneAndUpdate(
    {
      _id: batchObjectId,
      operatorId: operatorObjectId,
      status: "open",
      totalKg: batch.totalKg,
      availableKg: batch.availableKg,
      reservedKg: batch.reservedKg,
      updatedAt: batch.updatedAt,
    },
    { $set: update },
    { new: true, runValidators: true }
  ).lean();

  if (!updatedBatch) {
    throw createServiceError(
      "Batch could not be updated because it changed or is no longer available",
      409
    );
  }

  return updatedBatch;
}
