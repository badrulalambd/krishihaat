import {
  createOrder,
  getBuyerOrders,
  getBuyerOrderById,
  getOperatorOrders,
  getOperatorOrderById,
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
