import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles, requireVerifiedOperator } from "../../middlewares/role.middleware.js";
import {
  createOrderController,
  getBuyerOrdersController,
  getBuyerOrderByIdController,
  getBuyerOrderSummaryController,
  getOperatorDashboardSummaryController,
  getOperatorOrdersController,
  getOperatorOrderByIdController,
  getOperatorBatchOrdersController,
  dispatchOrderController,
  deliverOrderController,
  dispatchOperatorBatchController,
  deliverOperatorBatchController,
} from "./order.controller.js";

const router = Router();

router.post("/", authMiddleware, authorizeRoles("user"), createOrderController);

router.get("/", authMiddleware, authorizeRoles("user"), getBuyerOrdersController);
router.get("/summary", authMiddleware, authorizeRoles("user"), getBuyerOrderSummaryController);
router.get(
  "/operator/summary",
  authMiddleware,
  requireVerifiedOperator,
  getOperatorDashboardSummaryController
);
router.get("/operator", authMiddleware, requireVerifiedOperator, getOperatorOrdersController);
router.get(
  "/operator/batch/:batchId",
  authMiddleware,
  requireVerifiedOperator,
  getOperatorBatchOrdersController
);
router.patch(
  "/operator/batch/:batchId/dispatch",
  authMiddleware,
  requireVerifiedOperator,
  dispatchOperatorBatchController
);
router.patch(
  "/operator/batch/:batchId/deliver",
  authMiddleware,
  requireVerifiedOperator,
  deliverOperatorBatchController
);
router.get(
  "/operator/:id",
  authMiddleware,
  requireVerifiedOperator,
  getOperatorOrderByIdController
);
router.patch(
  "/operator/:id/dispatch",
  authMiddleware,
  requireVerifiedOperator,
  dispatchOrderController
);
router.patch(
  "/operator/:id/deliver",
  authMiddleware,
  requireVerifiedOperator,
  deliverOrderController
);
router.get("/:id", authMiddleware, authorizeRoles("user"), getBuyerOrderByIdController);

export default router;
