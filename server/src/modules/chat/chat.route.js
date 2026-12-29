import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { chatController } from "./chat.controller.js";

const router = Router();

const chatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many chat requests. Please wait a moment and try again.",
  },
});

router.post("/", chatRateLimiter, chatController);

export default router;
