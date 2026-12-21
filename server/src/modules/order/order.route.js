import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import { createOrderController } from "./order.controller.js";

const router = Router();

router.post("/", authMiddleware, authorizeRoles("user"), createOrderController);

export default router;
