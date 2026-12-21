import Stripe from "stripe";

const STRIPE_ZERO_DECIMAL_CURRENCIES = new Set([
  "bif",
  "clp",
  "djf",
  "gnf",
  "jpy",
  "kmf",
  "krw",
  "mga",
  "pyg",
  "rwf",
  "ugx",
  "vnd",
  "vuv",
  "xaf",
  "xof",
  "xpf",
]);

function requireStripeSecretKey() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (typeof secretKey !== "string" || !secretKey.trim()) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  return secretKey;
}

function normalizeStripeCurrency(value) {
  const currency = typeof value === "string" ? value.trim().toLowerCase() : "";

  if (!/^[a-z]{3}$/.test(currency)) {
    throw new Error("STRIPE_CURRENCY must be a three-letter ISO currency code");
  }

  return currency;
}

function getDecimalPlaces(currency) {
  // Stripe amounts are sent in the smallest currency unit.
  // Zero-decimal currencies use 0 decimal places; other supported Stripe currencies
  // (including BDT) use 2 decimal places.
  return STRIPE_ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
}

export const stripeCurrency = normalizeStripeCurrency(
  process.env.STRIPE_CURRENCY || "bdt"
);

export function toStripeMinorUnits(amount, currency = stripeCurrency) {
  const normalizedCurrency = normalizeStripeCurrency(currency);
  const decimalPlaces = getDecimalPlaces(normalizedCurrency);

  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new Error("Payment amount must be a finite number");
  }

  if (amount <= 0) {
    throw new Error("Payment amount must be greater than 0");
  }

  if (Math.abs(amount) > Number.MAX_SAFE_INTEGER) {
    throw new Error("Payment amount exceeds the safe numeric range");
  }

  const amountString = String(amount);

  if (/[eE]/.test(amountString)) {
    throw new Error("Payment amount format is not supported");
  }

  const unsigned = amountString.replace(/^[+-]/, "");
  const [wholePart, fractionPart = ""] = unsigned.split(".");

  if (!/^\d+$/.test(wholePart) || (fractionPart && !/^\d+$/.test(fractionPart))) {
    throw new Error("Payment amount is invalid");
  }

  if (fractionPart.length > decimalPlaces) {
    throw new Error("Payment amount has unsupported currency precision");
  }

  const paddedFraction = (fractionPart + "0".repeat(decimalPlaces)).slice(
    0,
    decimalPlaces
  );
  const minorUnitsString = `${wholePart}${paddedFraction}`.replace(/^0+(?=\d)/, "");
  const minorUnits = Number(minorUnitsString);

  if (!Number.isSafeInteger(minorUnits) || minorUnits < 1) {
    throw new Error("Payment amount is invalid");
  }

  return minorUnits;
}

export const stripe = new Stripe(requireStripeSecretKey());

export default stripe;
