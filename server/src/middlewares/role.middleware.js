const ALLOWED_ROLES = new Set(["user", "operator", "admin"]);

function forbidden(res) {
  return res.status(403).json({
    success: false,
    message: "You do not have permission to access this resource",
  });
}

export function authorizeRoles(...roles) {
  const allowedRoles = new Set(roles.filter((role) => ALLOWED_ROLES.has(role)));

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!allowedRoles.has(req.user.role)) {
      return forbidden(res);
    }

    return next();
  };
}

export const requireVerifiedOperator = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  if (req.user.role !== "operator" || req.user.isVerified !== true) {
    return forbidden(res);
  }

  return next();
};
