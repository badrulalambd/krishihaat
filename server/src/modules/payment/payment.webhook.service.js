import mongoose from "mongoose";
import Payment from "./payment.model.js";
import PaymentEvent from "./paymentEvent.model.js";
import Order from "../order/order.model.js";
import Batch from "../batch/batch.model.js";

const SUPPORTED_EVENT_TYPES = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
]);

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isDuplicateKeyError(error) {
  return error?.code === 11000;
}

function isEventIdDuplicateKey(error) {
  return (
    isDuplicateKeyError(error) &&
    Boolean(error?.keyPattern?.eventId || error?.keyValue?.eventId)
  );
}

function normalizeCurrency(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function roundAmount(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function assertSafeInteger(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isValidObjectIdString(value) {
  return typeof value === "string" && mongoose.isValidObjectId(value);
}

function getMetadataValue(metadata, key) {
  const value = metadata?.[key];
  return typeof value === "string" ? value.trim() : "";
}

function getSessionObject(event) {
  const session = event?.data?.object;
  if (!session || typeof session !== "object" || Array.isArray(session)) {
    throw createServiceError("Invalid webhook payload", 400);
  }
  return session;
}

function getPaymentIntentId(session) {
  return typeof session?.payment_intent === "string" && session.payment_intent.trim()
    ? session.payment_intent.trim()
    : null;
}

function buildIgnoredResult(reason) {
  return { outcome: "ignored", reason };
}

function buildProcessedResult(reason) {
  return { outcome: "processed", reason };
}

async function findExistingEvent(eventId, session) {
  return PaymentEvent.findOne({ eventId }).session(session).lean();
}

async function recordEventLedger({ eventId, eventType, objectId, status }, session) {
  await PaymentEvent.create(
    [
      {
        eventId,
        eventType,
        objectId: objectId || undefined,
        status,
        processedAt: new Date(),
      },
    ],
    { session }
  );
}

function getExpectedPaymentOutcome(eventType, session) {
  if (eventType === "checkout.session.completed") {
    if (session?.payment_status === "paid") return "paid";
    if (session?.payment_status === "unpaid") return "ignored_unpaid";
    return "invalid";
  }

  if (eventType === "checkout.session.async_payment_succeeded") {
    return session?.payment_status === "paid" && session?.status === "complete"
      ? "paid"
      : "invalid";
  }

  if (eventType === "checkout.session.async_payment_failed") {
    return "failed";
  }

  if (eventType === "checkout.session.expired") {
    return "expired";
  }

  return "unsupported";
}

function validateSessionForPaid(session) {
  if (typeof session?.id !== "string" || !session.id.trim()) {
    return "Checkout session ID is missing";
  }
  if (session?.status !== "complete") {
    return "Checkout session is not complete";
  }
  if (session?.payment_status !== "paid") {
    return "Checkout session is not paid";
  }
  return null;
}

function validateSessionBasics(session) {
  if (typeof session?.id !== "string" || !session.id.trim()) {
    return "Checkout session ID is missing";
  }
  return null;
}

function validateCommonMatch({ session, payment, order }) {
  const metadata = session?.metadata && typeof session.metadata === "object" ? session.metadata : {};

  const metadataPaymentId = getMetadataValue(metadata, "paymentId");
  const metadataOrderId = getMetadataValue(metadata, "orderId");
  const metadataBuyerId = getMetadataValue(metadata, "buyerId");

  if (!isValidObjectIdString(metadataPaymentId) || !isValidObjectIdString(metadataOrderId) || !isValidObjectIdString(metadataBuyerId)) {
    return "Payment metadata is invalid";
  }

  if (metadataPaymentId !== payment._id.toString()) {
    return "Payment metadata does not match";
  }

  if (metadataOrderId !== payment.orderId.toString() || metadataOrderId !== order._id.toString()) {
    return "Order metadata does not match";
  }

  if (metadataBuyerId !== payment.buyerId.toString() || metadataBuyerId !== order.buyerId.toString()) {
    return "Buyer metadata does not match";
  }

  if (payment.batchId.toString() !== order.batchId.toString()) {
    return "Payment batch does not match order";
  }

  if (payment.operatorId.toString() !== order.operatorId.toString()) {
    return "Payment operator does not match order";
  }

  const sessionCurrency = normalizeCurrency(session?.currency);
  const paymentCurrency = normalizeCurrency(payment.currency);
  if (!sessionCurrency || sessionCurrency !== paymentCurrency) {
    return "Currency does not match";
  }

  if (!assertSafeInteger(session?.amount_total) || session.amount_total !== payment.amountMinor) {
    return "Amount does not match";
  }

  if (typeof payment.amount !== "number" || !Number.isFinite(payment.amount) || payment.amount <= 0) {
    return "Stored payment amount is invalid";
  }

  if (typeof order.totalAmount !== "number" || !Number.isFinite(order.totalAmount) || order.totalAmount <= 0) {
    return "Stored order amount is invalid";
  }

  if (roundAmount(order.totalAmount) !== roundAmount(payment.amount)) {
    return "Order amount does not match payment";
  }

  return null;
}

async function loadPaymentForSession(sessionId, dbSession) {
  return Payment.findOne({ stripeCheckoutSessionId: sessionId }).session(dbSession);
}

async function loadOrderAndBatch(payment, dbSession) {
  const order = await Order.findOne({ _id: payment.orderId }).session(dbSession);
  if (!order) {
    return { error: "Order not found" };
  }

  const batch = await Batch.findOne({ _id: payment.batchId }).session(dbSession);
  if (!batch) {
    return { error: "Batch not found" };
  }

  if (order.batchId.toString() !== batch._id.toString()) {
    return { error: "Order batch does not match" };
  }

  if (order.operatorId.toString() !== batch.operatorId.toString()) {
    return { error: "Batch operator does not match order" };
  }

  if (payment.operatorId.toString() !== batch.operatorId.toString()) {
    return { error: "Payment operator does not match batch" };
  }

  return { order, batch };
}

async function applyPaidTransition({ event, session, dbSession }) {
  const sessionError = validateSessionForPaid(session);
  if (sessionError) {
    return buildIgnoredResult(sessionError);
  }

  const payment = await loadPaymentForSession(session.id, dbSession);
  if (!payment) {
    return buildIgnoredResult("Payment not found for session");
  }

  if (payment.status === "paid") {
    return buildIgnoredResult("Payment already paid");
  }

  if (payment.status !== "checkout_created") {
    return buildIgnoredResult("Payment is not eligible for paid transition");
  }

  const loaded = await loadOrderAndBatch(payment, dbSession);
  if (loaded.error) {
    return buildIgnoredResult(loaded.error);
  }

  const { order, batch } = loaded;
  const mismatch = validateCommonMatch({ session, payment, order });
  if (mismatch) {
    return buildIgnoredResult(mismatch);
  }

  if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
    return buildIgnoredResult("Order is not eligible for payment confirmation");
  }

  const quantityKg = order.quantityKg;
  if (typeof quantityKg !== "number" || !Number.isFinite(quantityKg) || quantityKg <= 0) {
    throw createServiceError("Order quantity is invalid", 500);
  }

  const paidAt = new Date();
  const paymentIntentId = getPaymentIntentId(session);
  const paymentUpdate = {
    $set: {
      status: "paid",
      paidAt,
    },
  };
  if (paymentIntentId) {
    paymentUpdate.$set.stripePaymentIntentId = paymentIntentId;
  }

  const paymentResult = await Payment.updateOne(
    {
      _id: payment._id,
      status: "checkout_created",
      stripeCheckoutSessionId: session.id,
      orderId: order._id,
      buyerId: order.buyerId,
      operatorId: order.operatorId,
      batchId: batch._id,
      amountMinor: session.amount_total,
    },
    paymentUpdate,
    { session: dbSession }
  );

  if (paymentResult.matchedCount !== 1) {
    throw createServiceError("Payment could not be updated for confirmation", 500);
  }

  const orderResult = await Order.updateOne(
    {
      _id: order._id,
      batchId: batch._id,
      buyerId: payment.buyerId,
      operatorId: payment.operatorId,
      status: "pending",
      paymentStatus: "unpaid",
      totalAmount: payment.amount,
      quantityKg,
    },
    {
      $set: {
        status: "confirmed",
        paymentStatus: "paid",
      },
    },
    { session: dbSession }
  );

  if (orderResult.matchedCount !== 1) {
    throw createServiceError("Order could not be updated for confirmation", 500);
  }

  const batchResult = await Batch.updateOne(
    {
      _id: batch._id,
      operatorId: payment.operatorId,
      reservedKg: { $gte: quantityKg },
      availableKg: { $gte: quantityKg },
    },
    {
      $inc: {
        reservedKg: -quantityKg,
        availableKg: -quantityKg,
      },
    },
    { session: dbSession }
  );

  if (batchResult.matchedCount !== 1) {
    throw createServiceError("Inventory could not be updated for confirmed payment", 500);
  }

  return buildProcessedResult("Payment confirmed");
}

async function applyFailureOrExpiredTransition({ session, dbSession, outcome }) {
  const sessionError = validateSessionBasics(session);
  if (sessionError) {
    return buildIgnoredResult(sessionError);
  }

  const payment = await loadPaymentForSession(session.id, dbSession);
  if (!payment) {
    return buildIgnoredResult("Payment not found for session");
  }

  if (payment.status === "paid") {
    return buildIgnoredResult("Payment already paid");
  }

  if (payment.status !== "checkout_created") {
    return buildIgnoredResult("Payment is not eligible for failure/expiry transition");
  }

  const loaded = await loadOrderAndBatch(payment, dbSession);
  if (loaded.error) {
    return buildIgnoredResult(loaded.error);
  }

  const { order, batch } = loaded;
  const mismatch = validateCommonMatch({ session, payment, order });
  if (mismatch) {
    return buildIgnoredResult(mismatch);
  }

  if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
    return buildIgnoredResult("Order is not eligible for failure/expiry transition");
  }

  const quantityKg = order.quantityKg;
  if (typeof quantityKg !== "number" || !Number.isFinite(quantityKg) || quantityKg <= 0) {
    throw createServiceError("Order quantity is invalid", 500);
  }

  const now = new Date();
  const isExpired = outcome === "expired";
  const paymentUpdate = {
    $set: {
      status: isExpired ? "expired" : "failed",
      ...(isExpired
        ? { expiredAt: now }
        : { failedAt: now, failureReason: "Checkout payment was not completed" }),
    },
  };

  const paymentResult = await Payment.updateOne(
    {
      _id: payment._id,
      status: "checkout_created",
      stripeCheckoutSessionId: session.id,
      orderId: order._id,
      buyerId: order.buyerId,
      operatorId: order.operatorId,
      batchId: batch._id,
      amountMinor: session.amount_total,
    },
    paymentUpdate,
    { session: dbSession }
  );

  if (paymentResult.matchedCount !== 1) {
    throw createServiceError("Payment could not be updated for failure/expiry", 500);
  }

  const orderResult = await Order.updateOne(
    {
      _id: order._id,
      batchId: batch._id,
      buyerId: payment.buyerId,
      operatorId: payment.operatorId,
      status: "pending",
      paymentStatus: "unpaid",
      totalAmount: payment.amount,
      quantityKg,
    },
    {
      $set: {
        status: "failed",
        paymentStatus: "unpaid",
      },
    },
    { session: dbSession }
  );

  if (orderResult.matchedCount !== 1) {
    throw createServiceError("Order could not be updated for failure/expiry", 500);
  }

  const batchResult = await Batch.updateOne(
    {
      _id: batch._id,
      operatorId: payment.operatorId,
      reservedKg: { $gte: quantityKg },
    },
    {
      $inc: {
        reservedKg: -quantityKg,
      },
    },
    { session: dbSession }
  );

  if (batchResult.matchedCount !== 1) {
    throw createServiceError("Inventory could not be released for failed/expired payment", 500);
  }

  return buildProcessedResult(isExpired ? "Payment expired" : "Payment failed");
}

async function handleSupportedEvent(event, session, dbSession) {
  const outcome = getExpectedPaymentOutcome(event.type, session);

  if (outcome === "ignored_unpaid") {
    return buildIgnoredResult("Checkout completed but payment not yet paid");
  }

  if (outcome === "invalid") {
    return buildIgnoredResult("Event payload is not eligible for processing");
  }

  if (outcome === "paid") {
    return applyPaidTransition({ event, session, dbSession });
  }

  if (outcome === "failed" || outcome === "expired") {
    return applyFailureOrExpiredTransition({ session, dbSession, outcome });
  }

  return buildIgnoredResult("Unsupported event outcome");
}

export async function processStripeWebhookEvent(event) {
  if (!event || typeof event !== "object" || typeof event.id !== "string" || !event.id.trim()) {
    throw createServiceError("Invalid webhook payload", 400);
  }

  const eventType = typeof event.type === "string" ? event.type : "unknown";
  const session = getSessionObject(event);
  const sessionId = typeof session.id === "string" ? session.id.trim() : undefined;

  let dbSession;
  try {
    dbSession = await mongoose.startSession();

    return await dbSession.withTransaction(async () => {
      const existingEvent = await findExistingEvent(event.id, dbSession);
      if (existingEvent) {
        return { outcome: "duplicate", reason: "Event already processed" };
      }

      let result;
      if (!SUPPORTED_EVENT_TYPES.has(eventType)) {
        result = buildIgnoredResult("Unsupported event type");
      } else {
        result = await handleSupportedEvent(event, session, dbSession);
      }

      // Record the ledger once per event inside the same transaction.
      await recordEventLedger(
        {
          eventId: event.id,
          eventType,
          objectId: sessionId,
          status: result.outcome === "processed" ? "processed" : "ignored",
        },
        dbSession
      );

      return result;
    });
  } catch (error) {
    // A concurrent delivery may win the eventId unique insert.
    if (isEventIdDuplicateKey(error)) {
      return { outcome: "duplicate", reason: "Event already processed" };
    }

    if (error && Number.isInteger(error.statusCode)) {
      throw error;
    }

    throw createServiceError("Webhook processing failed", 500);
  } finally {
    if (dbSession) {
      try {
        await dbSession.endSession();
      } catch {
        // Preserve primary result/error.
      }
    }
  }
}
