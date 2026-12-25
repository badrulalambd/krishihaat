import {
  createOrder,
  getBuyerOrders,
  getBuyerOrderById,
  getBuyerOrderSummary,
  getOperatorOrders,
  getOperatorOrderById,
  updateOperatorOrderStatus,
} from "./order.service.js";

function normalizeControllerError(error) {
  if (error && Number.isInteger(error.statusCode) && error.message) {
    return error;
  }

  const normalizedError = new Error("Internal server error");
  normalizedError.statusCode = 500;
  return normalizedError;
}

export async function createOrderController(req, res, next) {
  try {
    const order = await createOrder(req.user.id, req.body);

    return res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: order,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getBuyerOrdersController(req, res, next) {
  try {
    const result = await getBuyerOrders(req.user.id, req.query);

    return res.status(200).json({
      success: true,
      message: "Orders retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getBuyerOrderSummaryController(req, res, next) {
  try {
    const summary = await getBuyerOrderSummary(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Order summary retrieved successfully",
      data: summary,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getBuyerOrderByIdController(req, res, next) {
  try {
    const order = await getBuyerOrderById(req.user.id, req.params.id);

    return res.status(200).json({
      success: true,
      message: "Order retrieved successfully",
      data: order,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getOperatorOrdersController(req, res, next) {
  try {
    const result = await getOperatorOrders(req.user.id, req.query);

    return res.status(200).json({
      success: true,
      message: "Orders retrieved successfully",
      data: result,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function getOperatorOrderByIdController(req, res, next) {
  try {
    const order = await getOperatorOrderById(req.user.id, req.params.id);

    return res.status(200).json({
      success: true,
      message: "Order retrieved successfully",
      data: order,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function dispatchOrderController(req, res, next) {
  try {
    const order = await updateOperatorOrderStatus(req.user.id, req.params.id, "dispatched");

    return res.status(200).json({
      success: true,
      message: "Order dispatched successfully",
      data: order,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function deliverOrderController(req, res, next) {
  try {
    const order = await updateOperatorOrderStatus(req.user.id, req.params.id, "delivered");

    return res.status(200).json({
      success: true,
      message: "Order delivered successfully",
      data: order,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}
