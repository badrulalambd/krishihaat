import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import {
  createOrderController,
  getBuyerOrdersController,
  getBuyerOrderByIdController,
  getOperatorOrdersController,
  getOperatorOrderByIdController,
  dispatchOrderController,
  deliverOrderController,
} from "./order.controller.js";

const router = Router();

router.post("/", authMiddleware, authorizeRoles("user"), createOrderController);

router.get("/", authMiddleware, authorizeRoles("user"), getBuyerOrdersController);
router.get("/operator", authMiddleware, authorizeRoles("operator"), getOperatorOrdersController);
router.get(
  "/operator/:id",
  authMiddleware,
  authorizeRoles("operator"),
  getOperatorOrderByIdController
);
router.patch(
  "/operator/:id/dispatch",
  authMiddleware,
  authorizeRoles("operator"),
  dispatchOrderController
);
router.patch(
  "/operator/:id/deliver",
  authMiddleware,
  authorizeRoles("operator"),
  deliverOrderController
);
router.get("/:id", authMiddleware, authorizeRoles("user"), getBuyerOrderByIdController);

export default router;
