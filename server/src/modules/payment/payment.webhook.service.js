import mongoose from "mongoose";
import stripe from "../../config/stripe.js";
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

const TERMINAL_NEGATIVE_EVENT_TYPES = new Set([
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

function isStripePaymentIntentIdDuplicateKey(error) {
  return (
    isDuplicateKeyError(error) &&
    Boolean(
      error?.keyPattern?.stripePaymentIntentId || error?.keyValue?.stripePaymentIntentId
    )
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
  if (typeof session?.payment_intent !== "string") {
    return null;
  }

  const paymentIntentId = session.payment_intent.trim();
  if (!paymentIntentId) {
    return null;
  }

  // Strict format validation; do not persist malformed/unknown values.
  if (!/^pi_[A-Za-z0-9_]+$/.test(paymentIntentId)) {
    return null;
  }

  return paymentIntentId;
}

function buildIgnoredResult(reason) {
  return { outcome: "ignored", reason };
}

function buildProcessedResult(reason) {
  return { outcome: "processed", reason };
}

async function retrieveStripeCheckoutSession(sessionId) {
  try {
    return await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });
  } catch {
    throw createServiceError("Unable to verify checkout session state", 503);
  }
}

function getExpandedPaymentIntent(session) {
  const paymentIntent = session?.payment_intent;
  if (paymentIntent && typeof paymentIntent === "object" && !Array.isArray(paymentIntent)) {
    return paymentIntent;
  }
  return null;
}

function resolveTerminalNegativeOutcome(eventType, session) {
  if (!session || typeof session !== "object" || Array.isArray(session)) {
    return { outcome: "unresolved" };
  }

  if (session.payment_status === "paid") {
    return { outcome: "paid" };
  }

  if (eventType === "checkout.session.expired") {
    if (session.status === "expired" && session.payment_status !== "paid") {
      return { outcome: "expired" };
    }
    return { outcome: "unresolved" };
  }

  if (eventType === "checkout.session.async_payment_failed") {
    if (session.status !== "complete" || session.payment_status === "paid") {
      return { outcome: "unresolved" };
    }

    const paymentIntent = getExpandedPaymentIntent(session);
    if (!paymentIntent || typeof paymentIntent.status !== "string") {
      return { outcome: "unresolved" };
    }

    if (paymentIntent.status === "succeeded") {
      return { outcome: "paid" };
    }

    if (
      paymentIntent.status === "processing" ||
      paymentIntent.status === "requires_action" ||
      paymentIntent.status === "requires_confirmation" ||
      paymentIntent.status === "requires_capture"
    ) {
      return { outcome: "unresolved" };
    }

    // requires_payment_method alone is not sufficient proof of a terminal failure.
    if (paymentIntent.status === "requires_payment_method") {
      return { outcome: "unresolved" };
    }

    if (paymentIntent.status === "canceled") {
      return { outcome: "failed" };
    }

    return { outcome: "unresolved" };
  }

  return { outcome: "unresolved" };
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

function isStrictObjectIdString(value) {
  return typeof value === "string" && /^[a-fA-F0-9]{24}$/.test(value);
}

function getRecoveryMetadata(session) {
  const metadata = session?.metadata && typeof session.metadata === "object" ? session.metadata : {};
  const paymentId = getMetadataValue(metadata, "paymentId");
  const orderId = getMetadataValue(metadata, "orderId");
  const buyerId = getMetadataValue(metadata, "buyerId");

  if (!isStrictObjectIdString(paymentId) || !isStrictObjectIdString(orderId) || !isStrictObjectIdString(buyerId)) {
    return null;
  }

  return { paymentId, orderId, buyerId };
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

async function tryRecoverStrandedCreatingPayment({ session, dbSession }) {
  const sessionId = typeof session?.id === "string" ? session.id.trim() : "";
  if (!sessionId) {
    return { ignoreReason: "Checkout session ID is missing" };
  }

  const metadata = getRecoveryMetadata(session);
  if (!metadata) {
    return { ignoreReason: "Payment not found for session" };
  }

  const candidate = await Payment.findOne({ _id: metadata.paymentId }).session(dbSession);
  if (!candidate) {
    return { ignoreReason: "Payment not found for session" };
  }

  // Never overwrite an existing, different Stripe checkout session ID.
  if (
    typeof candidate.stripeCheckoutSessionId === "string" &&
    candidate.stripeCheckoutSessionId.trim() &&
    candidate.stripeCheckoutSessionId !== sessionId
  ) {
    return { ignoreReason: "Payment not found for session" };
  }

  // Only stranded creating attempts are eligible for session-id recovery.
  if (candidate.status !== "creating") {
    // If already bound to this same session, allow normal lookup/race handling.
    if (candidate.stripeCheckoutSessionId === sessionId && candidate.status === "checkout_created") {
      return { payment: candidate };
    }
    return { ignoreReason: "Payment not found for session" };
  }

  // Metadata must match the candidate payment before loading related records.
  if (
    candidate.orderId.toString() !== metadata.orderId ||
    candidate.buyerId.toString() !== metadata.buyerId
  ) {
    return { ignoreReason: "Payment not found for session" };
  }

  const loaded = await loadOrderAndBatch(candidate, dbSession);
  if (loaded.error) {
    return { ignoreReason: loaded.error };
  }

  const { order, batch } = loaded;
  const mismatch = validateCommonMatch({ session, payment: candidate, order });
  if (mismatch) {
    return { ignoreReason: mismatch };
  }

  if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
    return { ignoreReason: "Order is not eligible for payment recovery" };
  }

  const attachResult = await Payment.updateOne(
    {
      _id: candidate._id,
      status: "creating",
      orderId: candidate.orderId,
      buyerId: candidate.buyerId,
      operatorId: candidate.operatorId,
      batchId: candidate.batchId,
      amountMinor: candidate.amountMinor,
      $or: [
        { stripeCheckoutSessionId: { $exists: false } },
        { stripeCheckoutSessionId: null },
        { stripeCheckoutSessionId: "" },
        { stripeCheckoutSessionId: sessionId },
      ],
    },
    {
      $set: {
        stripeCheckoutSessionId: sessionId,
        status: "checkout_created",
      },
    },
    { session: dbSession }
  );

  let recovered = null;
  if (attachResult.matchedCount === 1) {
    recovered = await Payment.findOne({ _id: candidate._id }).session(dbSession);
  } else {
    // Race: checkout finalization or another recovery may have updated the record.
    recovered = await Payment.findOne({ _id: candidate._id }).session(dbSession);
  }

  if (!recovered) {
    throw createServiceError("Unable to verify checkout session state", 503);
  }

  // Never overwrite/use a different session ID; only continue on an exact match.
  if (recovered.stripeCheckoutSessionId !== sessionId) {
    if (
      typeof recovered.stripeCheckoutSessionId === "string" &&
      recovered.stripeCheckoutSessionId.trim() &&
      recovered.stripeCheckoutSessionId !== sessionId
    ) {
      return { ignoreReason: "Payment not found for session" };
    }
    // Ambiguous (e.g. still creating without session ID after race) - retry safely.
    throw createServiceError("Unable to verify checkout session state", 503);
  }

  if (recovered.status !== "checkout_created" && recovered.status !== "paid" && recovered.status !== "failed" && recovered.status !== "expired") {
    throw createServiceError("Unable to verify checkout session state", 503);
  }

  return { payment: recovered, order, batch };
}

async function resolvePaymentForSession({ session, dbSession }) {
  const sessionId = typeof session?.id === "string" ? session.id.trim() : "";
  const payment = await loadPaymentForSession(sessionId, dbSession);
  if (payment) {
    return { payment };
  }

  return tryRecoverStrandedCreatingPayment({ session, dbSession });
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

  const resolved = await resolvePaymentForSession({ session, dbSession });
  if (resolved.ignoreReason) {
    return buildIgnoredResult(resolved.ignoreReason);
  }

  const payment = resolved.payment;
  if (!payment) {
    return buildIgnoredResult("Payment not found for session");
  }

  if (payment.status === "paid") {
    return buildIgnoredResult("Payment already paid");
  }

  if (payment.status !== "checkout_created") {
    return buildIgnoredResult("Payment is not eligible for paid transition");
  }

  let order = resolved.order;
  let batch = resolved.batch;
  if (!order || !batch) {
    const loaded = await loadOrderAndBatch(payment, dbSession);
    if (loaded.error) {
      return buildIgnoredResult(loaded.error);
    }
    order = loaded.order;
    batch = loaded.batch;
  }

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

  const resolved = await resolvePaymentForSession({ session, dbSession });
  if (resolved.ignoreReason) {
    return buildIgnoredResult(resolved.ignoreReason);
  }

  const payment = resolved.payment;
  if (!payment) {
    return buildIgnoredResult("Payment not found for session");
  }

  if (payment.status === "paid") {
    return buildIgnoredResult("Payment already paid");
  }

  if (payment.status !== "checkout_created") {
    return buildIgnoredResult("Payment is not eligible for failure/expiry transition");
  }

  let order = resolved.order;
  let batch = resolved.batch;
  if (!order || !batch) {
    const loaded = await loadOrderAndBatch(payment, dbSession);
    if (loaded.error) {
      return buildIgnoredResult(loaded.error);
    }
    order = loaded.order;
    batch = loaded.batch;
  }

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
  const isSupportedEventType = SUPPORTED_EVENT_TYPES.has(eventType);
  const session = getSessionObject(event);
  const sessionId = typeof session.id === "string" ? session.id.trim() : undefined;

  if (isSupportedEventType && !sessionId) {
    throw createServiceError("Invalid webhook payload", 400);
  }

  // Fast-path duplicate check (authoritative check remains inside the transaction).
  const existingEvent = await PaymentEvent.findOne({ eventId: event.id }).lean();
  if (existingEvent) {
    return { outcome: "duplicate", reason: "Event already processed" };
  }

  let sessionForProcessing = session;
  let reconciledNegativeOutcome = null;

  if (isSupportedEventType && TERMINAL_NEGATIVE_EVENT_TYPES.has(eventType)) {
    // Reconcile Stripe's current session state before opening a MongoDB transaction.
    const reconciledSession = await retrieveStripeCheckoutSession(sessionId);
    const reconciliation = resolveTerminalNegativeOutcome(eventType, reconciledSession);

    if (reconciliation.outcome === "unresolved") {
      throw createServiceError("Unable to verify checkout session state", 503);
    }

    if (reconciliation.outcome === "paid") {
      reconciledNegativeOutcome = "paid";
      sessionForProcessing = reconciledSession;
    } else if (reconciliation.outcome === "expired" || reconciliation.outcome === "failed") {
      if (reconciliation.outcome !== getExpectedPaymentOutcome(eventType, reconciledSession)) {
        throw createServiceError("Unable to verify checkout session state", 503);
      }
      reconciledNegativeOutcome = reconciliation.outcome;
      sessionForProcessing = reconciledSession;
    } else {
      throw createServiceError("Unable to verify checkout session state", 503);
    }
  }

  let dbSession;
  try {
    dbSession = await mongoose.startSession();

    return await dbSession.withTransaction(async () => {
      const existingEventInTx = await findExistingEvent(event.id, dbSession);
      if (existingEventInTx) {
        return { outcome: "duplicate", reason: "Event already processed" };
      }

      let result;
      if (!SUPPORTED_EVENT_TYPES.has(eventType)) {
        result = buildIgnoredResult("Unsupported event type");
      } else if (reconciledNegativeOutcome === "paid") {
        // Stripe's current state indicates payment succeeded; never fail/expire.
        result = buildIgnoredResult("Negative event ignored because checkout session is paid");
      } else {
        result = await handleSupportedEvent(event, sessionForProcessing, dbSession);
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

    // Stripe PaymentIntent unique-index conflict: tx has already aborted; no business-state mutation committed.
    if (isStripePaymentIntentIdDuplicateKey(error)) {
      try {
        const existingEvent = await PaymentEvent.findOne({ eventId: event.id }).lean();
        if (existingEvent) {
          return { outcome: "duplicate", reason: "Event already processed" };
        }
      } catch {
        // Preserve retry when event state cannot be verified safely.
        console.error("Stripe webhook PaymentIntent conflict: unable to verify event state", {
          eventId: event.id,
          eventType,
          checkoutSessionId: sessionId,
        });
        throw createServiceError("Webhook processing failed", 500);
      }

      console.error("Stripe webhook PaymentIntent unique-index conflict requires investigation", {
        eventId: event.id,
        eventType,
        checkoutSessionId: sessionId,
      });

      // Do not acknowledge unresolved conflicts; keep Stripe retrying and conflict visible.
      throw createServiceError("Webhook processing failed", 500);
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
