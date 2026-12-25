import mongoose from "mongoose";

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

const PROFILE_PROJECTION = {
  _id: 1,
  name: 1,
  email: 1,
  image: 1,
  role: 1,
  phone: 1,
  district: 1,
  address: 1,
  farmName: 1,
  isVerified: 1,
  createdAt: 1,
};

function mapUserProfile(user) {
  return {
    id: user._id.toString(),
    name: user.name ?? null,
    email: user.email ?? null,
    image: user.image ?? null,
    role: user.role ?? null,
    phone: user.phone ?? null,
    district: user.district ?? null,
    address: user.address ?? null,
    farmName: user.farmName ?? null,
    isVerified: user.isVerified === true,
    createdAt: user.createdAt ?? null,
  };
}

export async function getCurrentUserProfile(userId) {
  assertValidObjectId(userId, "Invalid authenticated identity");

  const usersCollection = mongoose.connection.db.collection("users");
  const user = await usersCollection.findOne(
    { _id: toObjectId(userId) },
    { projection: PROFILE_PROJECTION }
  );

  if (!user) {
    throw createServiceError("User not found", 404);
  }

  return mapUserProfile(user);
}

const COMMON_EDITABLE_FIELDS = ["name", "phone", "district", "address"];
const OPERATOR_EDITABLE_FIELDS = [...COMMON_EDITABLE_FIELDS, "farmName"];

function normalizeOptionalString(value, fieldLabel) {
  if (typeof value !== "string") {
    throw createServiceError(`${fieldLabel} must be a string`, 400);
  }
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function normalizeRequiredName(value) {
  if (typeof value !== "string") {
    throw createServiceError("Name must be a string", 400);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw createServiceError("Name is required", 400);
  }
  if (trimmed.length > 100) {
    throw createServiceError("Name must be 100 characters or fewer", 400);
  }
  return trimmed;
}

function normalizePhone(value) {
  const normalized = normalizeOptionalString(value, "Phone number");
  if (normalized && normalized.length > 30) {
    throw createServiceError("Phone number must be 30 characters or fewer", 400);
  }
  return normalized;
}

function normalizeDistrict(value) {
  const normalized = normalizeOptionalString(value, "District");
  if (normalized && normalized.length > 100) {
    throw createServiceError("District must be 100 characters or fewer", 400);
  }
  return normalized;
}

function normalizeAddress(value) {
  const normalized = normalizeOptionalString(value, "Address");
  if (normalized && normalized.length > 300) {
    throw createServiceError("Address must be 300 characters or fewer", 400);
  }
  return normalized;
}

function normalizeFarmName(value) {
  const normalized = normalizeOptionalString(value, "Farm name");
  if (normalized && normalized.length > 120) {
    throw createServiceError("Farm name must be 120 characters or fewer", 400);
  }
  return normalized;
}

export async function updateCurrentUserProfile(userId, payload) {
  assertValidObjectId(userId, "Invalid authenticated identity");

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createServiceError("Request body must be a JSON object", 400);
  }

  const usersCollection = mongoose.connection.db.collection("users");
  const existingUser = await usersCollection.findOne(
    { _id: toObjectId(userId) },
    { projection: { _id: 1, role: 1 } }
  );

  if (!existingUser) {
    throw createServiceError("User not found", 404);
  }

  const role = typeof existingUser.role === "string" ? existingUser.role : "user";
  const allowedFields = role === "operator" ? OPERATOR_EDITABLE_FIELDS : COMMON_EDITABLE_FIELDS;
  const keys = Object.keys(payload);

  if (keys.length === 0) {
    throw createServiceError("At least one profile field is required", 400);
  }

  const disallowed = keys.filter((key) => !allowedFields.includes(key));
  if (disallowed.length > 0) {
    if (role !== "operator" && disallowed.includes("farmName")) {
      throw createServiceError("Farm name can only be updated by operators", 403);
    }
    throw createServiceError("Request contains unsupported or protected fields", 400);
  }

  const updates = {};

  if (Object.prototype.hasOwnProperty.call(payload, "name")) {
    updates.name = normalizeRequiredName(payload.name);
  }
  if (Object.prototype.hasOwnProperty.call(payload, "phone")) {
    updates.phone = normalizePhone(payload.phone);
  }
  if (Object.prototype.hasOwnProperty.call(payload, "district")) {
    updates.district = normalizeDistrict(payload.district);
  }
  if (Object.prototype.hasOwnProperty.call(payload, "address")) {
    updates.address = normalizeAddress(payload.address);
  }
  if (Object.prototype.hasOwnProperty.call(payload, "farmName")) {
    if (role !== "operator") {
      throw createServiceError("Farm name can only be updated by operators", 403);
    }
    updates.farmName = normalizeFarmName(payload.farmName);
  }

  if (Object.keys(updates).length === 0) {
    throw createServiceError("At least one valid profile field is required", 400);
  }

  updates.updatedAt = new Date();

  const updated = await usersCollection.findOneAndUpdate(
    { _id: toObjectId(userId) },
    { $set: updates },
    { returnDocument: "after", projection: PROFILE_PROJECTION }
  );

  const user = updated?.value ?? updated;
  if (!user || !user._id) {
    throw createServiceError("User not found", 404);
  }

  return mapUserProfile(user);
}
