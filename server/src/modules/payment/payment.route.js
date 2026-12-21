import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import { createCheckoutSessionController } from "./payment.controller.js";

const router = Router();

router.post(
  "/checkout",
  authMiddleware,
  authorizeRoles("user"),
  createCheckoutSessionController
);

export default router;
