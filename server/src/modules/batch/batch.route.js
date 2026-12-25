import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { requireVerifiedOperator } from "../../middlewares/role.middleware.js";
import {
  cancelBatchController,
  createBatchController,
  deleteBatchController,
  getBatchByIdController,
  getBatchesController,
  getOperatorBatchByIdController,
  getOperatorBatchesController,
  updateBatchController,
} from "./batch.controller.js";

const router = Router();

router.post("/", authMiddleware, requireVerifiedOperator, createBatchController);
router.get("/", getBatchesController);
router.get("/operator", authMiddleware, requireVerifiedOperator, getOperatorBatchesController);
router.get(
  "/operator/:id",
  authMiddleware,
  requireVerifiedOperator,
  getOperatorBatchByIdController
);
router.get("/:id", getBatchByIdController);
router.patch("/:id", authMiddleware, requireVerifiedOperator, updateBatchController);
router.patch("/:id/cancel", authMiddleware, requireVerifiedOperator, cancelBatchController);
router.delete("/:id", authMiddleware, requireVerifiedOperator, deleteBatchController);

export default router;
