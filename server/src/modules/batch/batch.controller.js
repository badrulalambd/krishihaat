import { createBatch } from "./batch.service.js";

function normalizeControllerError(error) {
  if (error && Number.isInteger(error.statusCode) && error.message) {
    return error;
  }

  const normalizedError = new Error("Internal server error");
  normalizedError.statusCode = 500;
  return normalizedError;
}

export async function createBatchController(req, res, next) {
  try {
    const batch = await createBatch(req.user.id, req.body);

    return res.status(201).json({
      success: true,
      message: "Batch created successfully",
      data: batch,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}
