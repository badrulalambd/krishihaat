import mongoose from "mongoose";
import Order from "../order/order.model.js";
import Payment from "./payment.model.js";
import { stripe, stripeCurrency, toStripeMinorUnits } from "../../config/stripe.js";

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

async function expireStripeSession(sessionId) {
  if (typeof sessionId !== "string" || !sessionId) {
    return;
  }

  try {
    await stripe.checkout.sessions.expire(sessionId);
  } catch {
    // Best-effort cleanup only; do not expose Stripe errors.
  }
}

async function retrieveStripeSession(sessionId) {
  try {
    return await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    throw createServiceError("Unable to verify existing payment session", 502);
  }
}

async function getExistingOpenCheckoutPayment(orderId) {
  const existingPayment = await Payment.findOne({
    orderId,
    status: "checkout_created",
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!existingPayment) {
    return null;
  }

  const session = await retrieveStripeSession(existingPayment.stripeCheckoutSessionId);

  if (isStripeSessionOpen(session) && typeof session.url === "string" && session.url) {
    return {
      paymentId: existingPayment._id.toString(),
      checkoutUrl: session.url,
      sessionId: existingPayment.stripeCheckoutSessionId,
      amount: existingPayment.amount,
      currency: existingPayment.currency,
    };
  }

  if (isStripeSessionExpired(session)) {
    await Payment.updateOne(
      { _id: existingPayment._id, status: "checkout_created" },
      { $set: { status: "expired", expiredAt: new Date() } }
    );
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

export async function createCheckoutSessionForOrder(buyerId, orderId) {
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

  const existingCheckout = await getExistingOpenCheckoutPayment(order._id);
  if (existingCheckout) {
    return existingCheckout;
  }

  const latestOrder = await Order.findOne({
    _id: orderObjectId,
    buyerId: buyerObjectId,
  }).lean();

  if (!latestOrder) {
    throw createServiceError("Order not found", 404);
  }

  if (latestOrder.status !== "pending" || latestOrder.paymentStatus !== "unpaid") {
    throw createServiceError("Only pending unpaid orders can be paid", 409);
  }

  if (getTrustedOrderAmount(latestOrder) !== amount) {
    throw createServiceError("Order amount changed; please retry payment", 409);
  }

  const clientUrl = getClientUrl();
  let session;

  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: stripeCurrency,
            unit_amount: amountMinor,
            product_data: {
              name: buildCheckoutProductName(latestOrder),
            },
          },
        },
      ],
      customer_email: latestOrder.buyerEmail,
      success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/payment/cancel?order_id=${latestOrder._id.toString()}`,
      metadata: {
        orderId: latestOrder._id.toString(),
        buyerId: latestOrder.buyerId.toString(),
      },
    });
  } catch {
    throw createServiceError("Unable to create payment session", 502);
  }

  if (!session?.id || typeof session.url !== "string" || !session.url) {
    await expireStripeSession(session?.id);
    throw createServiceError("Payment session could not be created", 502);
  }

  try {
    const payment = await Payment.create({
      orderId: latestOrder._id,
      buyerId: latestOrder.buyerId,
      operatorId: latestOrder.operatorId,
      batchId: latestOrder.batchId,
      provider: "stripe",
      currency: stripeCurrency,
      amount,
      amountMinor,
      status: "checkout_created",
      stripeCheckoutSessionId: session.id,
    });

    return {
      paymentId: payment._id.toString(),
      checkoutUrl: session.url,
      sessionId: session.id,
      amount,
      currency: stripeCurrency,
    };
  } catch (error) {
    await expireStripeSession(session.id);

    if (error?.code === 11000) {
      const recoveredCheckout = await getExistingOpenCheckoutPayment(latestOrder._id);
      if (recoveredCheckout) {
        return recoveredCheckout;
      }

      throw createServiceError("A payment session already exists for this order", 409);
    }

    throw createServiceError("Payment session could not be saved", 500);
  }
}
