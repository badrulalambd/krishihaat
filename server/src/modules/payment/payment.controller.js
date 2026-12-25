import mongoose from "mongoose";
import {
  createCheckoutSessionForOrder,
  getBuyerPaymentHistory,
  getPaymentStatusForBuyerOrder,
} from "./payment.service.js";

function normalizeControllerError(error) {
  if (error && Number.isInteger(error.statusCode) && error.message) {
    return error;
  }

  const normalizedError = new Error("Internal server error");
  normalizedError.statusCode = 500;
  return normalizedError;
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateCheckoutRequestBody(body) {
  if (!isPlainObject(body)) {
    return "Request body must be a JSON object";
  }

  const allowedFields = ["orderId"];
  const keys = Object.keys(body);
  const unexpectedFields = keys.filter((key) => !allowedFields.includes(key));

  if (unexpectedFields.length > 0) {
    return "Unexpected fields in request body";
  }

  if (!Object.prototype.hasOwnProperty.call(body, "orderId")) {
    return "Order ID is required";
  }

  if (typeof body.orderId !== "string" || !mongoose.isValidObjectId(body.orderId)) {
    return "Invalid order ID";
  }

  return null;
}

export async function createCheckoutSessionController(req, res, next) {
  try {
    const validationError = validateCheckoutRequestBody(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const result = await createCheckoutSessionForOrder(req.user.id, req.body.orderId);

    return res.status(200).json({
      success: true,
      message: "Checkout session created successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getPaymentStatusByOrderController(req, res, next) {
  try {
    const result = await getPaymentStatusForBuyerOrder(req.user.id, req.params.orderId);

    return res.status(200).json({
      success: true,
      message: "Payment status retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getBuyerPaymentHistoryController(req, res, next) {
  try {
    const result = await getBuyerPaymentHistory(req.user.id, req.query);

    return res.status(200).json({
      success: true,
      message: "Payment history retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}
