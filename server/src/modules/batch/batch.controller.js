import mongoose from "mongoose";
import {
  cancelOperatorBatch,
  createBatch,
  deleteOperatorBatch,
  getBatchById,
  getBatches,
  getOperatorBatchById,
  getOperatorBatches,
  updateBatch,
} from "./batch.service.js";

function normalizeControllerError(error) {
  if (error && Number.isInteger(error.statusCode) && error.message) {
    return error;
  }

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    const normalizedError = new Error("Invalid batch data");
    normalizedError.statusCode = 400;
    return normalizedError;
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

export async function getBatchesController(req, res, next) {
  try {
    const result = await getBatches(req.query);

    return res.status(200).json({
      success: true,
      message: "Batches retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getBatchByIdController(req, res, next) {
  try {
    const batch = await getBatchById(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Batch retrieved successfully",
      data: batch,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getOperatorBatchesController(req, res, next) {
  try {
    const result = await getOperatorBatches(req.user.id, req.query);

    return res.status(200).json({
      success: true,
      message: "Operator batches retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getOperatorBatchByIdController(req, res, next) {
  try {
    const batch = await getOperatorBatchById(req.user.id, req.params.id);

    return res.status(200).json({
      success: true,
      message: "Batch retrieved successfully",
      data: batch,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function updateBatchController(req, res, next) {
  try {
    const batch = await updateBatch(req.user.id, req.params.id, req.body);

    return res.status(200).json({
      success: true,
      message: "Batch updated successfully",
      data: batch,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function cancelBatchController(req, res, next) {
  try {
    const batch = await cancelOperatorBatch(req.user.id, req.params.id);

    return res.status(200).json({
      success: true,
      message: "Batch cancelled successfully",
      data: batch,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function deleteBatchController(req, res, next) {
  try {
    const result = await deleteOperatorBatch(req.user.id, req.params.id);

    return res.status(200).json({
      success: true,
      message: "Batch deleted successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}
