import mongoose from "mongoose";
import Crop from "./crop.model.js";
import Batch from "../batch/batch.model.js";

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

function assertNonEmptyString(value, fieldName, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw createServiceError(`${fieldName} is required`, 400);
  }

  const trimmed = value.trim();
  if (maxLength && trimmed.length > maxLength) {
    throw createServiceError(`${fieldName} cannot exceed ${maxLength} characters`, 400);
  }

  return trimmed;
}

function assertOptionalString(value, fieldName, maxLength) {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  if (typeof value !== "string") {
    throw createServiceError(`${fieldName} must be a string`, 400);
  }

  const trimmed = value.trim();
  if (maxLength && trimmed.length > maxLength) {
    throw createServiceError(`${fieldName} cannot exceed ${maxLength} characters`, 400);
  }

  return trimmed;
}

function assertValidImageUrl(value) {
  const image = assertNonEmptyString(value, "Image", 2000);

  try {
    const url = new URL(image);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Invalid protocol");
    }
  } catch {
    throw createServiceError("Crop image must be a valid HTTP/HTTPS URL", 400);
  }

  return image;
}

function validateCropInput(data = {}, { partial = false } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createServiceError("Request body must be a JSON object", 400);
  }

  const allowedFields = ["name", "category", "image", "season", "description"];
  const unexpectedFields = Object.keys(data).filter(
    (key) => !allowedFields.includes(key)
  );
  if (unexpectedFields.length > 0) {
    throw createServiceError("Unsupported crop field(s) in request body", 400);
  }

  const payload = {};

  if (Object.hasOwn(data, "name") || !partial) {
    payload.name = assertNonEmptyString(data.name, "Crop name", 100).toLowerCase();
  }

  if (Object.hasOwn(data, "category") || !partial) {
    const category = assertNonEmptyString(data.category, "Category", 50);
    if (!ALLOWED_CATEGORIES.has(category)) {
      throw createServiceError("Invalid crop category", 400);
    }
    payload.category = category;
  }

  if (Object.hasOwn(data, "image") || !partial) {
    payload.image = assertValidImageUrl(data.image);
  }

  if (Object.hasOwn(data, "season")) {
    payload.season = assertOptionalString(data.season, "Season", 120);
  }

  if (Object.hasOwn(data, "description")) {
    payload.description = assertOptionalString(data.description, "Description", 1000);
  }

  if (Object.keys(payload).length === 0) {
    throw createServiceError("At least one editable field is required", 400);
  }

  return payload;
}

async function assertUniqueCropName(name, excludeId = null) {
  const filter = { name };
  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existing = await Crop.findOne(filter).select({ _id: 1 }).lean();
  if (existing) {
    throw createServiceError("A crop with this name already exists", 409);
  }
}

export async function createCrop(data) {
  const payload = validateCropInput(data);
  await assertUniqueCropName(payload.name);

  try {
    return await Crop.create({ ...payload, isActive: true });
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

  const payload = validateCropInput(data, { partial: true });
  if (payload.name) {
    await assertUniqueCropName(payload.name, id);
  }

  try {
    return await Crop.findByIdAndUpdate(id, payload, {
      new: true,
      runValidators: true,
    }).lean();
  } catch (error) {
    handleDuplicateKeyError(error);
  }
}

export async function deleteCrop(id) {
  assertValidObjectId(id);

  const crop = await Crop.findById(id).select({ _id: 1, name: 1 }).lean();
  if (!crop) {
    throw createServiceError("Crop not found", 404);
  }

  const batchCount = await Batch.countDocuments({ cropId: crop._id });
  if (batchCount > 0) {
    throw createServiceError(
      `Cannot delete "${crop.name}" because ${batchCount} existing batch${batchCount === 1 ? "" : "es"} still reference this crop. Deactivate it instead to keep historical batch data intact.`,
      409
    );
  }

  await Crop.deleteOne({ _id: crop._id });
  return { id: crop._id.toString(), name: crop.name };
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
