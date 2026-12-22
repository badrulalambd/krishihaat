import stripe from "../../config/stripe.js";
import { processStripeWebhookEvent } from "./payment.webhook.service.js";

function getWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (typeof secret !== "string" || !secret.trim()) {
    return null;
  }

  return secret;
}

function getStripeSignature(req) {
  const signature = req.headers["stripe-signature"];
  return typeof signature === "string" ? signature : null;
}

function isValidRawBody(body) {
  return Buffer.isBuffer(body) || (typeof body === "string" && body.length > 0);
}

export async function stripeWebhookController(req, res) {
  const webhookSecret = getWebhookSecret();
  if (!webhookSecret) {
    return res.status(500).json({
      success: false,
      message: "Webhook configuration is incomplete",
    });
  }

  const signature = getStripeSignature(req);
  if (!signature || !isValidRawBody(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Invalid webhook signature or payload",
    });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch {
    return res.status(400).json({
      success: false,
      message: "Invalid webhook signature or payload",
    });
  }

  try {
    const result = await processStripeWebhookEvent(event);

    return res.status(200).json({
      success: true,
      message: "Webhook received",
      data: {
        outcome: result?.outcome || "ignored",
      },
    });
  } catch (error) {
    const statusCode =
      error && Number.isInteger(error.statusCode) ? error.statusCode : 500;

    if (statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook payload",
      });
    }

    if (statusCode === 503) {
      // Retryable reconciliation/state-verification failure; do not acknowledge as processed.
      return res.status(503).json({
        success: false,
        message: "Webhook processing temporarily unavailable",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed",
    });
  }
}
