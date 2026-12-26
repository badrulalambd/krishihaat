import mongoose from "mongoose";
import {
  getAdminDashboardSummary,
  listAdminBatches,
  listAdminTransactions,
  listAdminUsers,
  listOperators,
  updateOperatorVerification,
} from "./admin.service.js";

function normalizeControllerError(error) {
  if (error && Number.isInteger(error.statusCode) && error.message) {
    return error;
  }

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    const normalizedError = new Error("Invalid request data");
    normalizedError.statusCode = 400;
    return normalizedError;
  }

  const normalizedError = new Error("Internal server error");
  normalizedError.statusCode = 500;
  return normalizedError;
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateVerificationBody(body) {
  if (!isPlainObject(body)) {
    return "Request body must be a JSON object";
  }

  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== "isVerified") {
    return "Request body must contain only the isVerified field";
  }

  if (typeof body.isVerified !== "boolean") {
    return "isVerified must be a boolean";
  }

  return null;
}

export async function listOperatorsController(req, res, next) {
  try {
    const result = await listOperators(req.query);

    return res.status(200).json({
      success: true,
      message: "Operators retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function listAdminUsersController(req, res, next) {
  try {
    const result = await listAdminUsers(req.query);

    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function listAdminBatchesController(req, res, next) {
  try {
    const result = await listAdminBatches(req.query);

    return res.status(200).json({
      success: true,
      message: "Batches retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function listAdminTransactionsController(req, res, next) {
  try {
    const result = await listAdminTransactions(req.query);

    return res.status(200).json({
      success: true,
      message: "Transactions retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function updateOperatorVerificationController(req, res, next) {
  try {
    const validationError = validateVerificationBody(req.body);
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const operator = await updateOperatorVerification(req.params.id, req.body.isVerified);

    return res.status(200).json({
      success: true,
      message: "Operator verification updated successfully",
      data: operator,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getAdminDashboardSummaryController(req, res, next) {
  try {
    const summary = await getAdminDashboardSummary();

    return res.status(200).json({
      success: true,
      message: "Admin dashboard summary retrieved successfully",
      data: summary,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}
