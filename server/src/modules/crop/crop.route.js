import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import {
  createCrop,
  deactivateCrop,
  deleteCrop,
  getCropById,
  getCrops,
  reactivateCrop,
  updateCrop,
  uploadCropImage,
} from "./crop.controller.js";

const router = Router();

function includeInactive(req, _res, next) {
  // Express 5 exposes req.query as a re-parsed getter, so mutating it does not persist.
  req.includeInactive = true;
  next();
}

router.get("/", getCrops);
router.get("/admin", authMiddleware, authorizeRoles("admin"), includeInactive, getCrops);
router.get("/admin/:id", authMiddleware, authorizeRoles("admin"), includeInactive, getCropById);
router.get("/:id", getCropById);

router.post("/", authMiddleware, authorizeRoles("admin"), createCrop);
router.post(
  "/upload-image",
  authMiddleware,
  authorizeRoles("admin"),
  uploadCropImage
);
router.delete("/:id", authMiddleware, authorizeRoles("admin"), deleteCrop);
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
