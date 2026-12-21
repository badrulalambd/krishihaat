import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { requireVerifiedOperator } from "../../middlewares/role.middleware.js";
import { createBatchController } from "./batch.controller.js";

const router = Router();

router.post("/", authMiddleware, requireVerifiedOperator, createBatchController);

export default router;
