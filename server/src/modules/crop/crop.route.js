import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import {
  createCrop,
  deactivateCrop,
  getCropById,
  getCrops,
  reactivateCrop,
  updateCrop,
} from "./crop.controller.js";

const router = Router();

router.get("/", getCrops);
router.get("/:id", getCropById);

router.post("/", authMiddleware, authorizeRoles("admin"), createCrop);
router.patch(
  "/:id/deactivate",
  authMiddleware,
  authorizeRoles("admin"),
  deactivateCrop
);
router.patch(
  "/:id/reactivate",
  authMiddleware,
  authorizeRoles("admin"),
  reactivateCrop
);
router.patch("/:id", authMiddleware, authorizeRoles("admin"), updateCrop);

export default router;
