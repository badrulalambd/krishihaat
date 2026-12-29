import {
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_LENGTH,
  generateChatResponse,
  normalizeHistory,
  sanitizeChatMessage,
} from "./chat.service.js";

export async function chatController(req, res, next) {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a JSON object.",
      });
    }

    if (typeof body.message !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a message to send to the AI assistant.",
      });
    }

    const rawMessage = body.message.trim();
    if (!rawMessage) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty.",
      });
    }

    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      });
    }

    const message = sanitizeChatMessage(rawMessage);
    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid message.",
      });
    }

    if (body.history !== undefined && !Array.isArray(body.history)) {
      return res.status(400).json({
        success: false,
        message: "Conversation history must be an array.",
      });
    }

    const history = normalizeHistory(body.history ?? []).slice(-MAX_HISTORY_MESSAGES);
    const reply = await generateChatResponse({ message, history });

    return res.status(200).json({
      success: true,
      message: reply,
    });
  } catch (error) {
    // Service errors carry safe, user-facing messages; unexpected errors go to the global handler.
    if (error && Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode <= 599) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("[chat] Unexpected controller error:", error?.message || "Unknown error");
    return next(error);
  }
}
