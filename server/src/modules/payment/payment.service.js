import mongoose from "mongoose";
import Order from "../order/order.model.js";
import Payment from "./payment.model.js";
import { stripe, stripeCurrency, toStripeMinorUnits } from "../../config/stripe.js";

const ACTIVE_PAYMENT_STATUSES = ["creating", "checkout_created"];
const MAX_CREATING_ATTEMPT_STRIPE_RETRY_AGE_MS = 20 * 60 * 60 * 1000; // 20 hours (conservative; Stripe idempotency keys retained >=24h)
// Request-rejection errors where Stripe definitively did not create a session.
const DEFINITIVE_STRIPE_ERROR_TYPES = new Set([
  "StripeInvalidRequestError",
  "StripeAuthenticationError",
  "StripePermissionError",
  "StripeCardError",
]);

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function assertValidObjectId(value, message) {
  if (!mongoose.isValidObjectId(value)) {
    throw createServiceError(message, 400);
  }
}

function toObjectId(value) {
  return new mongoose.Types.ObjectId(value);
}

function getClientUrl() {
  const clientUrl = process.env.CLIENT_URL;

  if (typeof clientUrl !== "string" || !clientUrl.trim()) {
    throw createServiceError("Payment configuration is incomplete", 500);
  }

  return clientUrl.trim().replace(/\/+$/, "");
}

function getTrustedOrderAmount(order) {
  if (typeof order.totalAmount !== "number" || !Number.isFinite(order.totalAmount) || order.totalAmount <= 0) {
    throw createServiceError("Order total amount is invalid", 409);
  }

  return order.totalAmount;
}

function buildCheckoutProductName(order) {
  const batchTitle = typeof order.batchTitle === "string" ? order.batchTitle.trim() : "";
  const cropName = typeof order.cropName === "string" ? order.cropName.trim() : "";

  if (batchTitle && cropName) {
    return `${batchTitle} (${cropName})`;
  }

  return batchTitle || cropName || "KrishiHaat order";
}

function isStripeSessionOpen(session) {
  return session?.status === "open";
}

function isStripeSessionExpired(session) {
  return session?.status === "expired";
}

function isStripeSessionComplete(session) {
  return session?.status === "complete";
}

function isDefinitiveStripeFailure(error) {
  return DEFINITIVE_STRIPE_ERROR_TYPES.has(error?.type);
}

function buildIdempotencyKey(paymentId) {
  return `krishihaat_checkout_${paymentId.toString()}`;
}

function getCreatingAttemptAgeMs(payment) {
  const createdAt = payment?.createdAt;
  const createdAtMs = createdAt instanceof Date ? createdAt.getTime() : new Date(createdAt).getTime();
  if (!Number.isFinite(createdAtMs)) {
    return Number.POSITIVE_INFINITY;
  }
  if (createdAtMs > Date.now()) {
    return Number.POSITIVE_INFINITY;
  }
  return Date.now() - createdAtMs;
}

function assertCreatingAttemptRetryAgeAllowed(payment) {
  if (getCreatingAttemptAgeMs(payment) >= MAX_CREATING_ATTEMPT_STRIPE_RETRY_AGE_MS) {
    throw createServiceError(
      "Payment session creation requires reconciliation because the previous attempt is too old to retry safely",
      409
    );
  }
}

function buildSafePaymentResponse(payment, checkoutUrl, sessionId) {
  return {
    paymentId: payment._id.toString(),
    checkoutUrl,
    sessionId,
    amount: payment.amount,
    currency: payment.currency,
  };
}

function buildCheckoutSessionParams(order, payment, clientUrl) {
  return {
    mode: "payment",
    allowed_payment_method_types: ["card"],
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: payment.currency,
          unit_amount: payment.amountMinor,
          product_data: {
            name: buildCheckoutProductName(order),
          },
        },
      },
    ],
    customer_email: order.buyerEmail,
    success_url: `${clientUrl}/payment/success?order_id=${order._id.toString()}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/payment/cancel?order_id=${order._id}`,
    metadata: {
      orderId: order._id.toString(),
      buyerId: order.buyerId.toString(),
      paymentId: payment._id.toString(),
    },
  };
}

async function retrieveStripeSession(sessionId, { notFoundMessage, unavailableMessage }) {
  try {
    return await stripe.checkout.sessions.retrieve(sessionId);
  } catch (error) {
    if (error?.statusCode === 404) {
      throw createServiceError(notFoundMessage, 409);
    }

    throw createServiceError(unavailableMessage, 502);
  }
}

async function markPaymentExpired(payment) {
  const result = await Payment.updateOne(
    { _id: payment._id, status: "checkout_created" },
    { $set: { status: "expired", expiredAt: new Date() } }
  );

  if (result.matchedCount !== 1) {
    throw createServiceError("Payment session state could not be verified", 409);
  }
}

async function markPaymentFailed(paymentId, reason) {
  const result = await Payment.updateOne(
    { _id: paymentId, status: "creating" },
    {
      $set: {
        status: "failed",
        failedAt: new Date(),
        failureReason: reason,
      },
    }
  );

  if (result.matchedCount !== 1) {
    throw createServiceError("Payment attempt could not be updated after a provider error", 500);
  }
}

function assertSessionMatchesPayment(session, payment) {
  const sessionCurrency =
    typeof session?.currency === "string" ? session.currency.toLowerCase() : "";
  const paymentCurrency =
    typeof payment?.currency === "string" ? payment.currency.toLowerCase() : "";

  if (sessionCurrency !== paymentCurrency) {
    return false;
  }

  if (session?.amount_total !== payment.amountMinor) {
    return false;
  }

  return true;
}

function assertSessionMetadataMatchesTrustedRecords(session, payment, order) {
  const metadata =
    session?.metadata && typeof session.metadata === "object" && !Array.isArray(session.metadata)
      ? session.metadata
      : null;

  const metadataPaymentId =
    typeof metadata?.paymentId === "string" ? metadata.paymentId.trim() : "";
  const metadataOrderId = typeof metadata?.orderId === "string" ? metadata.orderId.trim() : "";
  const metadataBuyerId = typeof metadata?.buyerId === "string" ? metadata.buyerId.trim() : "";

  if (!metadataPaymentId || !metadataOrderId || !metadataBuyerId) {
    throw createServiceError("Existing payment session does not match the order payment", 409);
  }

  if (
    !mongoose.isValidObjectId(metadataPaymentId) ||
    !mongoose.isValidObjectId(metadataOrderId) ||
    !mongoose.isValidObjectId(metadataBuyerId)
  ) {
    throw createServiceError("Existing payment session does not match the order payment", 409);
  }

  const paymentId = payment._id.toString();
  const paymentOrderId = payment.orderId.toString();
  const paymentBuyerId = payment.buyerId.toString();
  const orderId = order._id.toString();
  const orderBuyerId = order.buyerId.toString();

  if (metadataPaymentId !== paymentId) {
    throw createServiceError("Existing payment session does not match the order payment", 409);
  }

  if (metadataOrderId !== paymentOrderId || metadataOrderId !== orderId) {
    throw createServiceError("Existing payment session does not match the order payment", 409);
  }

  if (metadataBuyerId !== paymentBuyerId || metadataBuyerId !== orderBuyerId) {
    throw createServiceError("Existing payment session does not match the order payment", 409);
  }
}

async function resolveCheckoutCreatedPayment(payment, { buyerId, orderId }) {
  const order = await loadTrustedPayableOrderForPayment({ buyerId, orderId, payment });

  const session = await retrieveStripeSession(payment.stripeCheckoutSessionId, {
    notFoundMessage: "Payment session could not be verified",
    unavailableMessage: "Unable to verify existing payment session",
  });

  if (isStripeSessionOpen(session)) {
    if (typeof session.url !== "string" || !session.url) {
      throw createServiceError("Existing payment session is not payable", 409);
    }

    if (!assertSessionMatchesPayment(session, payment)) {
      throw createServiceError("Existing payment session does not match the order payment", 409);
    }

    assertSessionMetadataMatchesTrustedRecords(session, payment, order);

    return buildSafePaymentResponse(payment, session.url, payment.stripeCheckoutSessionId);
  }

  if (isStripeSessionExpired(session)) {
    await markPaymentExpired(payment);
    return null;
  }

  if (isStripeSessionComplete(session)) {
    throw createServiceError(
      "Payment is already completed or awaiting confirmation for this order",
      409
    );
  }

  throw createServiceError("Existing payment session is not payable", 409);
}

async function finalizeCreatingPayment(payment, session, { buyerId, orderId }) {
  if (!session?.id || typeof session.url !== "string" || !session.url) {
    throw createServiceError("Payment session could not be created", 502);
  }

  const order = await loadTrustedPayableOrderForPayment({ buyerId, orderId, payment });

  if (!assertSessionMatchesPayment(session, payment)) {
    throw createServiceError("Payment session does not match the order payment", 409);
  }

  assertSessionMetadataMatchesTrustedRecords(session, payment, order);

  const result = await Payment.updateOne(
    { _id: payment._id, status: "creating" },
    {
      $set: {
        status: "checkout_created",
        stripeCheckoutSessionId: session.id,
      },
    }
  );

  if (result.matchedCount !== 1) {
    const current = await Payment.findById(payment._id).lean();
    if (
      current?.status === "checkout_created" &&
      current.stripeCheckoutSessionId === session.id
    ) {
      return buildSafePaymentResponse(current, session.url, session.id);
    }

    throw createServiceError("Payment session could not be finalized", 409);
  }

  return buildSafePaymentResponse(payment, session.url, session.id);
}

async function loadPayableOrder(buyerId, orderId) {
  assertValidObjectId(buyerId, "Invalid buyer ID");
  assertValidObjectId(orderId, "Invalid order ID");

  const buyerObjectId = toObjectId(buyerId);
  const orderObjectId = toObjectId(orderId);

  const order = await Order.findOne({
    _id: orderObjectId,
    buyerId: buyerObjectId,
  }).lean();

  if (!order) {
    throw createServiceError("Order not found", 404);
  }

  if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
    throw createServiceError("Only pending unpaid orders can be paid", 409);
  }

  const amount = getTrustedOrderAmount(order);

  let amountMinor;
  try {
    amountMinor = toStripeMinorUnits(amount, stripeCurrency);
  } catch {
    throw createServiceError("Order total amount is invalid", 409);
  }

  return { order, amount, amountMinor };
}

function assertOrderMatchesPayment(order, payment) {
  if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
    throw createServiceError("Only pending unpaid orders can be paid", 409);
  }

  const amount = getTrustedOrderAmount(order);

  if (amount !== payment.amount) {
    throw createServiceError("Order amount changed; please retry payment", 409);
  }

  if (payment.currency !== stripeCurrency) {
    throw createServiceError("Payment currency does not match the current configuration", 409);
  }

  let amountMinor;
  try {
    amountMinor = toStripeMinorUnits(amount, stripeCurrency);
  } catch {
    throw createServiceError("Order total amount is invalid", 409);
  }

  if (amountMinor !== payment.amountMinor) {
    throw createServiceError("Order amount changed; please retry payment", 409);
  }
}

async function loadTrustedPayableOrderForPayment({ buyerId, orderId, payment }) {
  const { order } = await loadPayableOrder(buyerId, orderId);

  if (payment.orderId.toString() !== order._id.toString()) {
    throw createServiceError("Payment session does not match the order payment", 409);
  }

  if (
    payment.buyerId.toString() !== buyerId.toString() ||
    order.buyerId.toString() !== buyerId.toString() ||
    payment.buyerId.toString() !== order.buyerId.toString()
  ) {
    throw createServiceError("Payment session does not match the order payment", 409);
  }

  // Re-validates pending/unpaid state and trusted amount/currency consistency.
  assertOrderMatchesPayment(order, payment);

  return order;
}

async function createStripeCheckoutSession(payment, order) {
  const clientUrl = getClientUrl();
  const params = buildCheckoutSessionParams(order, payment, clientUrl);
  const idempotencyKey = buildIdempotencyKey(payment._id);

  try {
    return await stripe.checkout.sessions.create(params, { idempotencyKey });
  } catch (error) {
    // Rate limit is retryable; preserve the same attempt/idempotency key.
    if (error?.type === "StripeRateLimitError") {
      throw createServiceError("Payment session creation is pending verification; please retry", 503);
    }

    // An in-flight request with the same idempotency key may still succeed.
    // Preserve the creating attempt; do not mark failed or create a new attempt.
    if (error?.type === "StripeIdempotencyError" && error?.code === "idempotency_key_in_use") {
      throw createServiceError("Payment session creation is pending verification; please retry", 503);
    }

    // Idempotency parameter mismatch indicates a conflicting reuse of the same key.
    // Preserve the existing attempt for investigation; do not fail it or create a new attempt.
    if (error?.type === "StripeIdempotencyError") {
      throw createServiceError("Payment session could not be verified; please retry later", 409);
    }

    if (isDefinitiveStripeFailure(error)) {
      try {
        await markPaymentFailed(payment._id, "Stripe rejected the checkout session request");
      } catch (markError) {
        if (markError?.statusCode) {
          throw markError;
        }

        throw createServiceError("Payment attempt could not be updated after a provider error", 500);
      }

      throw createServiceError("Unable to create payment session", 502);
    }

    // Ambiguous/network/timeout/API errors: preserve the creating attempt so the same
    // payment record and idempotency key can be retried safely.
    throw createServiceError("Payment session creation is pending verification; please retry", 503);
  }
}

async function resumeCreatingPayment(payment, buyerId, orderId) {
  const { order } = await loadPayableOrder(buyerId, orderId);
  assertOrderMatchesPayment(order, payment);

  if (typeof payment.stripeCheckoutSessionId === "string" && payment.stripeCheckoutSessionId.trim()) {
    const session = await retrieveStripeSession(payment.stripeCheckoutSessionId, {
      notFoundMessage: "Payment session could not be verified",
      unavailableMessage: "Unable to verify existing payment session",
    });

    if (isStripeSessionOpen(session)) {
      return finalizeCreatingPayment(payment, session, { buyerId, orderId });
    }

    if (isStripeSessionExpired(session)) {
      const result = await Payment.updateOne(
        { _id: payment._id, status: "creating" },
        { $set: { status: "expired", expiredAt: new Date() } }
      );

      if (result.matchedCount !== 1) {
        throw createServiceError("Payment session state could not be verified", 409);
      }

      return null;
    }

    if (isStripeSessionComplete(session)) {
      throw createServiceError(
        "Payment is already completed or awaiting confirmation for this order",
        409
      );
    }

    throw createServiceError("Existing payment session is not payable", 409);
  }

  // Guard: do not reuse the same Stripe idempotency key for an old no-session creating attempt.
  assertCreatingAttemptRetryAgeAllowed(payment);

  const session = await createStripeCheckoutSession(payment, order);
  return finalizeCreatingPayment(payment, session, { buyerId, orderId });
}

async function getActivePayment(orderId) {
  return Payment.findOne({
    orderId,
    status: { $in: ACTIVE_PAYMENT_STATUSES },
  })
    .sort({ createdAt: -1 })
    .lean();
}

export async function createCheckoutSessionForOrder(buyerId, orderId) {
  const { order, amount, amountMinor } = await loadPayableOrder(buyerId, orderId);

  const existingActive = await getActivePayment(order._id);
  if (existingActive) {
    if (existingActive.status === "checkout_created") {
      const existingCheckout = await resolveCheckoutCreatedPayment(existingActive, {
        buyerId,
        orderId,
      });
      if (existingCheckout) {
        return existingCheckout;
      }
      // Expired checkout_created was marked expired; fall through to create a fresh attempt.
    } else if (existingActive.status === "creating") {
      const resumed = await resumeCreatingPayment(existingActive, buyerId, orderId);
      if (resumed) {
        return resumed;
      }
      // Creating attempt was reconciled as expired; fall through to create a fresh attempt.
    }
  }

  // Re-read order before creating a new durable attempt.
  const { order: latestOrder, amount: latestAmount, amountMinor: latestAmountMinor } =
    await loadPayableOrder(buyerId, orderId);

  // Guard against amount drift between reads.
  if (latestAmount !== amount || latestAmountMinor !== amountMinor) {
    throw createServiceError("Order amount changed; please retry payment", 409);
  }

  let payment;
  try {
    payment = await Payment.create({
      orderId: latestOrder._id,
      buyerId: latestOrder.buyerId,
      operatorId: latestOrder.operatorId,
      batchId: latestOrder.batchId,
      provider: "stripe",
      currency: stripeCurrency,
      amount: latestAmount,
      amountMinor: latestAmountMinor,
      status: "creating",
    });
  } catch (error) {
    if (error?.code === 11000) {
      const raced = await getActivePayment(latestOrder._id);
      if (raced?.status === "checkout_created") {
        const recovered = await resolveCheckoutCreatedPayment(raced, {
          buyerId,
          orderId,
        });
        if (recovered) {
          return recovered;
        }
        throw createServiceError("A payment session already exists for this order", 409);
      }

      if (raced?.status === "creating") {
        const resumed = await resumeCreatingPayment(raced, buyerId, orderId);
        if (resumed) {
          return resumed;
        }
        throw createServiceError("Payment session could not be created; please retry", 409);
      }

      throw createServiceError("A payment session already exists for this order", 409);
    }

    throw createServiceError("Payment session could not be created", 500);
  }

  const session = await createStripeCheckoutSession(payment, latestOrder);
  return finalizeCreatingPayment(payment, session, { buyerId, orderId });
}

export async function getPaymentStatusForBuyerOrder(buyerId, orderId) {
  assertValidObjectId(buyerId, "Invalid buyer ID");
  assertValidObjectId(orderId, "Invalid order ID");

  const buyerObjectId = toObjectId(buyerId);
  const orderObjectId = toObjectId(orderId);

  const order = await Order.findOne({
    _id: orderObjectId,
    buyerId: buyerObjectId,
  })
    .select({ _id: 1 })
    .lean();

  if (!order) {
    throw createServiceError("Order not found", 404);
  }

  const payment = await Payment.findOne({
    orderId: orderObjectId,
    buyerId: buyerObjectId,
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!payment) {
    throw createServiceError("Payment not found for this order", 404);
  }

  return {
    paymentId: payment._id.toString(),
    orderId: payment.orderId.toString(),
    status: payment.status,
    amount: payment.amount,
    currency: payment.currency,
    createdAt: payment.createdAt,
    paidAt: payment.paidAt ?? null,
    failedAt: payment.failedAt ?? null,
    expiredAt: payment.expiredAt ?? null,
  };
}

function parsePaymentHistoryPagination(query = {}) {
  const rawPage = query.page;
  const rawLimit = query.limit;

  let page = 1;
  if (rawPage !== undefined) {
    const parsed = typeof rawPage === "string" ? Number(rawPage.trim()) : Number(rawPage);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw createServiceError("Page must be a positive integer", 400);
    }
    page = parsed;
  }

  let limit = 10;
  if (rawLimit !== undefined) {
    const parsed = typeof rawLimit === "string" ? Number(rawLimit.trim()) : Number(rawLimit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      throw createServiceError("Limit must be an integer between 1 and 100", 400);
    }
    limit = parsed;
  }

  return { page, limit, skip: (page - 1) * limit };
}

function buildTransactionReference(paymentId) {
  const id = String(paymentId);
  return `PAY-${id.slice(-8).toUpperCase()}`;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isPaidOrder(order) {
  return Boolean(order?.paidPayment) || order?.paymentStatus === "paid";
}

function derivePaymentHistoryStatus(order) {
  if (isPaidOrder(order)) return "paid";
  if (order?.status === "cancelled") return "cancelled";

  const latestStatus = order?.latestPayment?.status;
  if (latestStatus === "failed") return "failed";
  if (latestStatus === "expired") return "expired";
  if (latestStatus === "creating" || latestStatus === "checkout_created") return "pending";

  return "unpaid";
}

function pickRelevantPayment(order) {
  if (order?.paidPayment && typeof order.paidPayment === "object") {
    return order.paidPayment;
  }
  if (order?.latestPayment && typeof order.latestPayment === "object") {
    return order.latestPayment;
  }
  return null;
}

function formatPaymentMethod(provider) {
  if (typeof provider !== "string") return null;
  const trimmed = provider.trim();
  if (!trimmed) return null;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export async function getBuyerPaymentHistory(buyerId, query = {}) {
  assertValidObjectId(buyerId, "Invalid buyer ID");

  if (!query || typeof query !== "object" || Array.isArray(query)) {
    throw createServiceError("Query must be an object", 400);
  }

  const buyerObjectId = toObjectId(buyerId);
  const { page, limit, skip } = parsePaymentHistoryPagination(query);

  const [result] = await Order.aggregate([
    { $match: { buyerId: buyerObjectId } },
    { $sort: { createdAt: -1 } },
    {
      $lookup: {
        from: "payments",
        let: { orderId: "$_id", buyerId: "$buyerId" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$orderId", "$$orderId"] },
                  { $eq: ["$buyerId", "$$buyerId"] },
                ],
              },
            },
          },
          { $sort: { createdAt: -1 } },
          { $project: { _id: 1, status: 1, createdAt: 1, provider: 1 } },
        ],
        as: "paymentAttempts",
      },
    },
    {
      $addFields: {
        paidPayment: {
          $first: {
            $filter: {
              input: "$paymentAttempts",
              as: "p",
              cond: { $eq: ["$$p.status", "paid"] },
            },
          },
        },
        latestPayment: { $first: "$paymentAttempts" },
      },
    },
    {
      $facet: {
        total: [{ $count: "count" }],
        summary: [
          {
            $group: {
              _id: null,
              successfulCount: {
                $sum: {
                  $cond: [
                    {
                      $or: [
                        { $ne: ["$paidPayment", null] },
                        { $eq: ["$paymentStatus", "paid"] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              totalPaid: {
                $sum: {
                  $cond: [
                    {
                      $or: [
                        { $ne: ["$paidPayment", null] },
                        { $eq: ["$paymentStatus", "paid"] },
                      ],
                    },
                    "$totalAmount",
                    0,
                  ],
                },
              },
              failedOrExpiredCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        {
                          $not: {
                            $or: [
                              { $ne: ["$paidPayment", null] },
                              { $eq: ["$paymentStatus", "paid"] },
                            ],
                          },
                        },
                        {
                          $or: [
                            { $eq: ["$status", "cancelled"] },
                            { $in: ["$latestPayment.status", ["failed", "expired"]] },
                          ],
                        },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ],
        rows: [
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 1,
              cropName: 1,
              image: 1,
              totalAmount: 1,
              status: 1,
              paymentStatus: 1,
              createdAt: 1,
              paidPayment: 1,
              latestPayment: 1,
            },
          },
        ],
      },
    },
  ]);

  const totalCount = result?.total?.[0]?.count ?? 0;
  const summaryRow = result?.summary?.[0];
  const rows = Array.isArray(result?.rows) ? result.rows : [];
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  return {
    payments: rows.map((order) => {
      const relevantPayment = pickRelevantPayment(order);
      const derivedStatus = derivePaymentHistoryStatus(order);

      return {
        orderId: order._id.toString(),
        transactionReference: relevantPayment?._id
          ? buildTransactionReference(relevantPayment._id)
          : null,
        cropName: typeof order.cropName === "string" ? order.cropName : null,
        cropImage: typeof order.image === "string" ? order.image : null,
        amount: typeof order.totalAmount === "number" ? order.totalAmount : 0,
        currency: "bdt",
        method: formatPaymentMethod(relevantPayment?.provider),
        status: derivedStatus,
        createdAt: order.createdAt,
      };
    }),
    pagination: {
      totalCount,
      currentPage: page,
      pageSize: limit,
      totalPages,
    },
    summary: {
      successfulCount: summaryRow?.successfulCount ?? 0,
      totalPaid: roundMoney(summaryRow?.totalPaid ?? 0),
      failedOrExpiredCount: summaryRow?.failedOrExpiredCount ?? 0,
    },
  };
}
