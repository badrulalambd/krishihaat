import mongoose from "mongoose";
import Crop from "./crop.model.js";

const ALLOWED_SORT_FIELDS = new Set(["name", "category", "createdAt"]);
const ALLOWED_CATEGORIES = new Set([
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
]);

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertValidObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw createServiceError("Invalid crop ID", 400);
  }
}

function normalizePagination(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || 10;
  const limit = Math.min(100, Math.max(1, rawLimit));

  return { page, limit };
}

function normalizeSort(query = {}) {
  const sortBy = ALLOWED_SORT_FIELDS.has(query.sortBy) ? query.sortBy : "createdAt";
  const sortOrder = query.sortOrder === "asc" ? 1 : -1;

  return { [sortBy]: sortOrder };
}

function buildCropFilter(query = {}, options = {}) {
  const filter = {};

  if (!options.includeInactive) {
    filter.isActive = true;
  }

  if (typeof query.search === "string" && query.search.trim()) {
    filter.name = { $regex: query.search.trim(), $options: "i" };
  }

  if (typeof query.category === "string" && ALLOWED_CATEGORIES.has(query.category)) {
    filter.category = query.category;
  }

  return filter;
}

function handleDuplicateKeyError(error) {
  if (error?.code === 11000) {
    throw createServiceError("A crop with this name already exists", 409);
  }

  throw error;
}

function pickCropData(data = {}) {
  const allowedFields = ["name", "category", "image", "season", "description", "isActive"];
  const payload = {};

  for (const field of allowedFields) {
    if (Object.hasOwn(data, field)) {
      payload[field] = data[field];
    }
  }

  return payload;
}

export async function createCrop(data) {
  try {
    return await Crop.create(pickCropData(data));
  } catch (error) {
    handleDuplicateKeyError(error);
  }
}

export async function getCrops(query = {}, options = {}) {
  const { page, limit } = normalizePagination(query);
  const sort = normalizeSort(query);
  const filter = buildCropFilter(query, options);
  const skip = (page - 1) * limit;

  const [totalItems, crops] = await Promise.all([
    Crop.countDocuments(filter),
    Crop.find(filter).sort(sort).skip(skip).limit(limit).lean(),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    crops,
    pagination: {
      totalItems,
      currentPage: page,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

export async function getCropById(id, options = {}) {
  assertValidObjectId(id);

  const filter = { _id: id };
  if (!options.includeInactive) {
    filter.isActive = true;
  }

  return Crop.findOne(filter).lean();
}

export async function updateCrop(id, data) {
  assertValidObjectId(id);

  const update = pickCropData(data);
  delete update.isActive;

  try {
    return await Crop.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    }).lean();
  } catch (error) {
    handleDuplicateKeyError(error);
  }
}

export async function deactivateCrop(id) {
  assertValidObjectId(id);

  return Crop.findByIdAndUpdate(
    id,
    { isActive: false },
    { new: true, runValidators: true }
  ).lean();
}

export async function reactivateCrop(id) {
  assertValidObjectId(id);

  return Crop.findByIdAndUpdate(
    id,
    { isActive: true },
    { new: true, runValidators: true }
  ).lean();
}
