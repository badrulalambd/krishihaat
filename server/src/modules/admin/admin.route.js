import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import {
  getAdminDashboardSummaryController,
  listAdminUsersController,
  listOperatorsController,
  updateOperatorVerificationController,
} from "./admin.controller.js";

const router = Router();

router.get("/dashboard/summary", authMiddleware, authorizeRoles("admin"), getAdminDashboardSummaryController);
router.get("/users", authMiddleware, authorizeRoles("admin"), listAdminUsersController);
router.get("/operators", authMiddleware, authorizeRoles("admin"), listOperatorsController);
router.patch(
  "/operators/:id/verification",
  authMiddleware,
  authorizeRoles("admin"),
  updateOperatorVerificationController
);

export default router;
