import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles, requireVerifiedOperator } from "../../middlewares/role.middleware.js";

const router = Router();

router.get("/me", authMiddleware, (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      isVerified: req.user.isVerified,
    },
  });
});

router.get(
  "/operator-check",
  authMiddleware,
  requireVerifiedOperator,
  (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role,
        isVerified: req.user.isVerified,
      },
    });
  }
);

router.get("/admin-check", authMiddleware, authorizeRoles("admin"), (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      isVerified: req.user.isVerified,
    },
  });
});

export default router;
