"use client";

import Link from "next/link";
import {
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  LogIn,
  ShoppingBasket,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type PreOrderFormProps = {
  _id: string;
  cropName: string;
  pricePerKg: number;
  deliveryCharge: number;
  minOrderKg: number;
  availableKg: number;
};

type TouchedFields = {
  quantity: boolean;
  buyerPhone: boolean;
  deliveryAddress: boolean;
  deliveryDistrict: boolean;
};

type OrderConfirmation = {
  _id: string;
  quantityKg: number;
  totalAmount: number;
  paymentStatus: string;
};

const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";
const fieldClassName = "h-10 bg-white";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatBdt(value: number) {
  return `৳${formatNumber(value)}`;
}

function subscribeToJwtChanges(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(JWT_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(JWT_CHANGE_EVENT, onChange);
  };
}

function getJwtSnapshot() {
  return sessionStorage.getItem(JWT_STORAGE_KEY);
}

function getServerJwtSnapshot() {
  return null;
}

function readServerMessage(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") {
    return undefined;
  }

  const message = (payload as { message?: unknown }).message;
  return typeof message === "string" ? message : undefined;
}

function parseOrderConfirmation(payload: unknown): OrderConfirmation | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const body = payload as {
    success?: unknown;
    data?: {
      _id?: unknown;
      quantityKg?: unknown;
      totalAmount?: unknown;
      paymentStatus?: unknown;
    };
  };
  const data = body.data;

  if (body.success !== true || !data) {
    return null;
  }

  if (
    typeof data._id !== "string" ||
    !data._id ||
    typeof data.quantityKg !== "number" ||
    !Number.isFinite(data.quantityKg) ||
    typeof data.totalAmount !== "number" ||
    !Number.isFinite(data.totalAmount) ||
    typeof data.paymentStatus !== "string" ||
    !data.paymentStatus
  ) {
    return null;
  }

  return {
    _id: data._id,
    quantityKg: data.quantityKg,
    totalAmount: data.totalAmount,
    paymentStatus: data.paymentStatus,
  };
}

function getErrorMessage(status: number, serverMessage: string | undefined, minOrderKg: number) {
  switch (status) {
    case 400:
      if (serverMessage === "Quantity is below the batch minimum order") {
        return `Minimum order is ${formatNumber(minOrderKg)} kg. Please adjust your quantity and try again.`;
      }
      return "Please check your quantity and delivery details, then try again.";
    case 401:
      return "Your session has expired or you are not signed in. Please sign in again.";
    case 403:
      return "Only buyer accounts can place pre-orders. Please sign in with a buyer account.";
    case 404:
      return "This harvest or account could not be found. Please refresh the page and try again.";
    case 409:
      return "This harvest is no longer available or does not have enough stock. Please refresh for updated availability.";
    case 503:
      return "The sign-in service is temporarily unavailable. Please try again shortly.";
    default:
      return "We couldn't place your pre-order right now. Please try again shortly.";
  }
}

export function PreOrderForm({
  _id,
  cropName,
  pricePerKg,
  deliveryCharge,
  minOrderKg,
  availableKg,
}: PreOrderFormProps) {
  const idPrefix = useId();
  const [quantity, setQuantity] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryDistrict, setDeliveryDistrict] = useState("");
  const [touched, setTouched] = useState<TouchedFields>({
    quantity: false,
    buyerPhone: false,
    deliveryAddress: false,
    deliveryDistrict: false,
  });
  const jwt = useSyncExternalStore(
    subscribeToJwtChanges,
    getJwtSnapshot,
    getServerJwtSnapshot
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [isCreatingCheckout, setIsCreatingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutNeedsSignIn, setCheckoutNeedsSignIn] = useState(false);
  const checkoutLockRef = useRef(false);
  const submitLockRef = useRef(false);

  const hasQuantityInput = quantity.trim() !== "";
  const parsedQuantity = Number(quantity);
  const isNumericQuantity = hasQuantityInput && Number.isFinite(parsedQuantity);

  function getQuantityError() {
    if (!hasQuantityInput) {
      return touched.quantity ? "Enter a quantity in kilograms." : "";
    }
    if (!isNumericQuantity || parsedQuantity <= 0) {
      return "Enter a valid quantity greater than 0 kg.";
    }
    if (parsedQuantity < minOrderKg) {
      return `Minimum order is ${formatNumber(minOrderKg)} kg.`;
    }
    if (parsedQuantity > availableKg) {
      return `Only ${formatNumber(availableKg)} kg is available for this harvest.`;
    }
    return "";
  }

  const quantityError = getQuantityError();
  const phoneError =
    touched.buyerPhone && !buyerPhone.trim() ? "Buyer phone number is required." : "";
  const addressError =
    touched.deliveryAddress && !deliveryAddress.trim() ? "Delivery address is required." : "";
  const districtError =
    touched.deliveryDistrict && !deliveryDistrict.trim() ? "Delivery district is required." : "";

  const validQuantity = !quantityError && isNumericQuantity ? parsedQuantity : 0;
  const subtotal = Math.round(validQuantity * pricePerKg * 100) / 100;
  const total = Math.round((subtotal + deliveryCharge) * 100) / 100;

  const canSubmit =
    isNumericQuantity &&
    !quantityError &&
    buyerPhone.trim().length > 0 &&
    deliveryAddress.trim().length > 0 &&
    deliveryDistrict.trim().length > 0;
  const isSignedIn = Boolean(jwt);
  const needsSignIn = !isSignedIn && !confirmation;
  const fieldsDisabled = isSubmitting || Boolean(confirmation);
  const loginHref = `/login?next=${encodeURIComponent(`/batches/${_id}`)}`;

  function handleChange(
    setter: (value: string) => void,
    field: keyof TouchedFields
  ): (event: ChangeEvent<HTMLInputElement>) => void {
    return (event) => {
      setter(event.target.value);
      if (!touched[field]) {
        setTouched((current) => ({ ...current, [field]: true }));
      }
    };
  }

  function handleBlur(field: keyof TouchedFields) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  async function handleCheckout() {
    if (
      !confirmation ||
      checkoutLockRef.current ||
      isCreatingCheckout
    ) {
      return;
    }

    setCheckoutError(null);
    setCheckoutNeedsSignIn(false);

    const token = sessionStorage.getItem(JWT_STORAGE_KEY);

    if (!token) {
      setCheckoutNeedsSignIn(true);
      setCheckoutError("Your session has expired. Please sign in again to continue.");
      return;
    }

    checkoutLockRef.current = true;
    setIsCreatingCheckout(true);

    try {
      const baseUrl = (
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
      ).replace(/\/+$/, "");

      const response = await fetch(`${baseUrl}/api/payments/checkout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: confirmation._id,
        }),
      });

      let responseBody: unknown = null;

      try {
        responseBody = await response.json();
      } catch {
        // Handled by the response validation below.
      }

      if (!response.ok) {
        switch (response.status) {
          case 401:
            setCheckoutNeedsSignIn(true);
            setCheckoutError("Your session has expired. Please sign in again to continue.");
            break;
          case 403:
            setCheckoutError("Only buyer accounts can make payments.");
            break;
          case 404:
            setCheckoutError("The order or payment record could not be found.");
            break;
          case 409:
            setCheckoutError(
              readServerMessage(responseBody) ||
              "This order cannot be paid right now. Please check its payment status."
            );
            break;
          case 502:
          case 503:
            setCheckoutError(
              "The payment service is temporarily unavailable or the session is being verified. Please try again shortly."
            );
            break;
          default:
            setCheckoutError("We couldn't start your payment. Please try again.");
        }

        return;
      }

      const body = responseBody as {
        success?: unknown;
        data?: {
          checkoutUrl?: unknown;
          sessionId?: unknown;
          amount?: unknown;
          currency?: unknown;
        };
      } | null;

      const data = body?.data;

      if (
        body?.success !== true ||
        !data ||
        typeof data.checkoutUrl !== "string" ||
        typeof data.sessionId !== "string" ||
        !data.sessionId.trim() ||
        typeof data.amount !== "number" ||
        data.amount !== confirmation.totalAmount ||
        typeof data.currency !== "string" ||
        data.currency.toLowerCase() !== "bdt"
      ) {
        setCheckoutError(
          "The payment session response could not be verified. Please try again."
        );
        return;
      }

      let checkoutUrl: URL;

      try {
        checkoutUrl = new URL(data.checkoutUrl);
      } catch {
        setCheckoutError("The payment provider returned an invalid Checkout URL.");
        return;
      }

      if (
        checkoutUrl.protocol !== "https:" ||
        checkoutUrl.hostname !== "checkout.stripe.com" ||
        (checkoutUrl.port !== "" && checkoutUrl.port !== "443") ||
        checkoutUrl.username !== "" ||
        checkoutUrl.password !== ""
      ) {
        setCheckoutError("The payment provider returned an untrusted Checkout URL.");
        return;
      }

      window.location.assign(checkoutUrl.toString());
    } catch {
      setCheckoutError(
        "We couldn't connect to the payment service. Please try again."
      );
    } finally {
      checkoutLockRef.current = false;
      setIsCreatingCheckout(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting || confirmation) {
      return;
    }

    setTouched({
      quantity: true,
      buyerPhone: true,
      deliveryAddress: true,
      deliveryDistrict: true,
    });
    setSubmitError(null);

    if (!canSubmit) {
      return;
    }

    const token = sessionStorage.getItem(JWT_STORAGE_KEY);
    if (!token) {
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const baseUrl = (
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
      ).replace(/\/+$/, "");

      const response = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          batchId: _id,
          quantityKg: parsedQuantity,
          buyerPhone: buyerPhone.trim(),
          deliveryAddress: deliveryAddress.trim(),
          deliveryDistrict: deliveryDistrict.trim(),
        }),
      });

      if (response.status === 201) {
        let responseBody: unknown = null;
        try {
          responseBody = await response.json();
        } catch {
          // Handled below as an invalid confirmation payload.
        }

        const order = parseOrderConfirmation(responseBody);
        if (order) {
          setConfirmation(order);
          return;
        }

        setSubmitError(
          "Your pre-order was submitted, but the confirmation could not be displayed. Please check your orders."
        );
        return;
      }

      let responseBody: unknown = null;
      try {
        responseBody = await response.json();
      } catch {
        // Fall back to status-based messaging.
      }

      setSubmitError(
        getErrorMessage(response.status, readServerMessage(responseBody), minOrderKg)
      );
    } catch {
      setSubmitError("We couldn't place your pre-order right now. Please try again shortly.");
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  const quantityFieldId = `${idPrefix}-quantity`;
  const phoneFieldId = `${idPrefix}-phone`;
  const addressFieldId = `${idPrefix}-address`;
  const districtFieldId = `${idPrefix}-district`;
  const submitNoteId = `${idPrefix}-submit-note`;

  return (
    <section
      data-batch-id={_id}
      aria-labelledby={`${idPrefix}-title`}
      className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
          <ShoppingBasket className="size-5" aria-hidden="true" />
        </div>
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-brand-green uppercase">
            <span className="size-1.5 rounded-full bg-brand-gold" aria-hidden="true" />
            Buyer pre-order
          </p>
          <h2 id={`${idPrefix}-title`} className="mt-1 text-xl font-semibold text-brand-ink sm:text-2xl">
            Reserve {cropName}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose your quantity and delivery details to preview your order total.
          </p>
        </div>
      </div>

      {confirmation ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-xl border border-brand-green/25 bg-brand-green/5 p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-green" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-brand-ink">Pre-order placed</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Your harvest reservation has been created. Complete your payment
                securely through Stripe Checkout.
              </p>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Order ID</dt>
                  <dd className="mt-1 break-all font-mono font-medium text-brand-ink">
                    {confirmation._id}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Quantity</dt>
                  <dd className="mt-1 font-medium text-brand-ink">
                    {formatNumber(confirmation.quantityKg)} kg
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Total amount</dt>
                  <dd className="mt-1 font-semibold text-brand-green">
                    {formatBdt(confirmation.totalAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Payment status</dt>
                  <dd className="mt-1 font-medium capitalize text-brand-ink">
                    {confirmation.paymentStatus}
                  </dd>
                </div>
              </dl>
              {confirmation.paymentStatus === "unpaid" && (
                <div className="mt-5 border-t border-border pt-4">
                  {checkoutError && (
                    <div
                      role="alert"
                      className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    >
                      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                      <span>{checkoutError}</span>

                      {checkoutNeedsSignIn && (
                        <Link
                          href={loginHref}
                          className="font-semibold underline underline-offset-4"
                        >
                          Sign in
                        </Link>
                      )}
                    </div>
                  )}

                  <Button
                    type="button"
                    onClick={handleCheckout}
                    disabled={isCreatingCheckout}
                    className="h-11 w-full"
                  >
                    {isCreatingCheckout ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        Preparing secure checkout...
                      </>
                    ) : (
                      "Pay Now"
                    )}
                  </Button>

                  <p className="mt-2 text-center text-xs text-muted-foreground">
                    Secure payment powered by Stripe.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {needsSignIn ? (
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-brand-gold/50 bg-brand-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <LogIn className="mt-0.5 size-5 shrink-0 text-brand-green" aria-hidden="true" />
            <div>
              <p className="font-semibold text-brand-ink">Sign in to place a pre-order</p>
              <p className="mt-1 text-sm text-muted-foreground">
                You need a buyer account to reserve this harvest.
              </p>
            </div>
          </div>
          <Link
            href={loginHref}
            className={cn(buttonVariants({ variant: "default", size: "default" }), "w-full sm:w-auto")}
          >
            Sign in
          </Link>
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
          {needsSignIn ? (
            <Link href={loginHref} className="font-medium underline underline-offset-4">
              Sign in
            </Link>
          ) : null}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isSubmitting}
        className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start"
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor={quantityFieldId} className="mb-2 text-foreground">
              Quantity (kg)
            </Label>
            <Input
              id={quantityFieldId}
              name="quantityKg"
              type="number"
              inputMode="decimal"
              min={minOrderKg}
              max={availableKg}
              step="any"
              placeholder={`Minimum ${formatNumber(minOrderKg)} kg`}
              value={quantity}
              disabled={fieldsDisabled}
              onChange={handleChange(setQuantity, "quantity")}
              onBlur={() => handleBlur("quantity")}
              aria-invalid={Boolean(quantityError)}
              aria-describedby={`${quantityFieldId}-hint${quantityError ? ` ${quantityFieldId}-error` : ""}`}
              className={fieldClassName}
            />
            <p id={`${quantityFieldId}-hint`} className="mt-1.5 text-xs text-muted-foreground">
              Minimum {formatNumber(minOrderKg)} kg · {formatNumber(availableKg)} kg available
            </p>
            {quantityError && (
              <p id={`${quantityFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {quantityError}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor={phoneFieldId} className="mb-2 text-foreground">
              Buyer phone number
            </Label>
            <Input
              id={phoneFieldId}
              name="buyerPhone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="e.g. 01XXXXXXXXX"
              value={buyerPhone}
              disabled={fieldsDisabled}
              onChange={handleChange(setBuyerPhone, "buyerPhone")}
              onBlur={() => handleBlur("buyerPhone")}
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? `${phoneFieldId}-error` : undefined}
              className={fieldClassName}
            />
            {phoneError && (
              <p id={`${phoneFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {phoneError}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor={addressFieldId} className="mb-2 text-foreground">
              Delivery address
            </Label>
            <Input
              id={addressFieldId}
              name="deliveryAddress"
              type="text"
              autoComplete="street-address"
              maxLength={250}
              placeholder="House, road, and area"
              value={deliveryAddress}
              disabled={fieldsDisabled}
              onChange={handleChange(setDeliveryAddress, "deliveryAddress")}
              onBlur={() => handleBlur("deliveryAddress")}
              aria-invalid={Boolean(addressError)}
              aria-describedby={addressError ? `${addressFieldId}-error` : undefined}
              className={fieldClassName}
            />
            {addressError && (
              <p id={`${addressFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {addressError}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor={districtFieldId} className="mb-2 text-foreground">
              Delivery district
            </Label>
            <Input
              id={districtFieldId}
              name="deliveryDistrict"
              type="text"
              autoComplete="address-level2"
              maxLength={100}
              placeholder="e.g. Dhaka"
              value={deliveryDistrict}
              disabled={fieldsDisabled}
              onChange={handleChange(setDeliveryDistrict, "deliveryDistrict")}
              onBlur={() => handleBlur("deliveryDistrict")}
              aria-invalid={Boolean(districtError)}
              aria-describedby={districtError ? `${districtFieldId}-error` : undefined}
              className={fieldClassName}
            />
            {districtError && (
              <p id={`${districtFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {districtError}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-brand-surface/70 p-4 sm:p-5">
          <h3 className="text-base font-semibold text-brand-ink">Order summary</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {validQuantity > 0
              ? `${formatNumber(validQuantity)} kg × ${formatBdt(pricePerKg)}`
              : "Enter a valid quantity to see your total"}
          </p>

          <dl className="mt-5 space-y-3 text-sm" aria-live="polite">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Product subtotal</dt>
              <dd className="font-medium text-brand-ink">{formatBdt(subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Delivery charge</dt>
              <dd className="font-medium text-brand-ink">{formatBdt(deliveryCharge)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
              <dt className="font-semibold text-brand-ink">Total</dt>
              <dd className="text-lg font-bold text-brand-green">
                {validQuantity > 0 ? formatBdt(total) : "—"}
              </dd>
            </div>
          </dl>

          <Button
            type="submit"
            disabled={isSubmitting || !canSubmit || needsSignIn || Boolean(confirmation)}
            aria-describedby={submitNoteId}
            className="mt-6 h-11 w-full text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Placing pre-order...
              </>
            ) : confirmation ? (
              "Pre-order placed"
            ) : needsSignIn ? (
              "Sign in to place pre-order"
            ) : (
              "Place pre-order"
            )}
          </Button>

          <p
            id={submitNoteId}
            className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground"
          >
            <Info className="mt-0.5 size-3.5 shrink-0 text-brand-green" aria-hidden="true" />
            {confirmation
              ? "Your order total and payment status are shown in the confirmation above."
              : "The total shown is a preview; the final amount is confirmed by the server when you place the order."}
          </p>
        </div>
      </form>
    </section>
  );
}
