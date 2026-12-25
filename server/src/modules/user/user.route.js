import { Router } from "express";
import authMiddleware from "../../middlewares/auth.middleware.js";
import {
  getCurrentUserProfileController,
  updateCurrentUserProfileController,
} from "./user.controller.js";

const router = Router();

router.get("/me", authMiddleware, getCurrentUserProfileController);

router.patch("/me", authMiddleware, updateCurrentUserProfileController);

export default router;
