import { getCurrentUserProfile, updateCurrentUserProfile } from "./user.service.js";

function normalizeControllerError(error) {
  if (error && Number.isInteger(error.statusCode) && error.message) {
    return error;
  }

  const normalizedError = new Error("Internal server error");
  normalizedError.statusCode = 500;
  return normalizedError;
}

export async function getCurrentUserProfileController(req, res, next) {
  try {
    const profile = await getCurrentUserProfile(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Profile retrieved successfully",
      data: profile,
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}

export async function updateCurrentUserProfileController(req, res, next) {
  try {
    const profile = await updateCurrentUserProfile(req.user.id, req.body);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: {
        user: profile,
      },
    });
  } catch (error) {
    return next(normalizeControllerError(error));
  }
}
