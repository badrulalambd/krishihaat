import mongoose from "mongoose";
import * as cropService from "./crop.service.js";

function sendError(res, statusCode, message) {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}

function handleControllerError(res, error) {
  if (error?.statusCode && typeof error.statusCode === "number") {
    return sendError(res, error.statusCode, error.message || "Request failed");
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return sendError(res, 400, "Invalid crop data");
  }

  if (error instanceof mongoose.Error.CastError) {
    return sendError(res, 400, "Invalid request data");
  }

  return sendError(res, 500, "Internal server error");
}

function normalizePaginationQuery(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || 10;
  const limit = Math.min(100, Math.max(1, rawLimit));

  return {
    page,
    limit,
    search: typeof query.search === "string" ? query.search : undefined,
    category: typeof query.category === "string" ? query.category : undefined,
    sortBy: typeof query.sortBy === "string" ? query.sortBy : undefined,
    sortOrder: typeof query.sortOrder === "string" ? query.sortOrder : undefined,
  };
}

function canIncludeInactive(req) {
  return req.user?.role === "admin" && req.query?.includeInactive === "true";
}

function sanitizeCropUpdatePayload(body = {}) {
  const payload = { ...body };
  delete payload.isActive;
  return payload;
}

export async function createCrop(req, res) {
  try {
    const crop = await cropService.createCrop(req.body);

    return res.status(201).json({
      success: true,
      message: "Crop created successfully",
      data: crop,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
}

export async function getCrops(req, res) {
  try {
    const query = normalizePaginationQuery(req.query);
    const result = await cropService.getCrops(query, {
      includeInactive: canIncludeInactive(req),
    });

    return res.status(200).json({
      success: true,
      message: "Crops retrieved successfully",
      data: result,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
}

export async function getCropById(req, res) {
  try {
    const crop = await cropService.getCropById(req.params.id, {
      includeInactive: canIncludeInactive(req),
    });

    if (!crop) {
      return sendError(res, 404, "Crop not found");
    }

    return res.status(200).json({
      success: true,
      message: "Crop retrieved successfully",
      data: crop,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
}

export async function updateCrop(req, res) {
  try {
    const crop = await cropService.updateCrop(
      req.params.id,
      sanitizeCropUpdatePayload(req.body)
    );

    if (!crop) {
      return sendError(res, 404, "Crop not found");
    }

    return res.status(200).json({
      success: true,
      message: "Crop updated successfully",
      data: crop,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
}

export async function deactivateCrop(req, res) {
  try {
    const crop = await cropService.deactivateCrop(req.params.id);

    if (!crop) {
      return sendError(res, 404, "Crop not found");
    }

    return res.status(200).json({
      success: true,
      message: "Crop deactivated successfully",
      data: crop,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
}

export async function reactivateCrop(req, res) {
  try {
    const crop = await cropService.reactivateCrop(req.params.id);

    if (!crop) {
      return sendError(res, 404, "Crop not found");
    }

    return res.status(200).json({
      success: true,
      message: "Crop reactivated successfully",
      data: crop,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
}
