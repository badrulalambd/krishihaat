import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import { getCurrentUserProfileController } from "./user.controller.js";

const router = Router();

router.get("/me", authMiddleware, getCurrentUserProfileController);

export default router;
