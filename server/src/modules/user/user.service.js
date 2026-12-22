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

export async function getCurrentUserProfile(userId) {
  assertValidObjectId(userId, "Invalid authenticated identity");

  const usersCollection = mongoose.connection.db.collection("users");
  const user = await usersCollection.findOne(
    { _id: toObjectId(userId) },
    {
      projection: {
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
      },
    }
  );

  if (!user) {
    throw createServiceError("User not found", 404);
  }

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
