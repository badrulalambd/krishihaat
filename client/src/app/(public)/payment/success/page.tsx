
"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock3,
  AlertCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

type PaymentStatus =
  | "paid"
  | "checkout_created"
  | "failed"
  | "expired";

type ViewState =
  | "loading"
  | "paid"
  | "processing"
  | "failed"
  | "expired"
  | "unauthorized"
  | "error";

const NEXT_PUBLIC_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";

const POLL_INTERVAL = 2000;
const MAX_ATTEMPTS = 15;

function storeJwt(token: string) {
  sessionStorage.setItem(JWT_STORAGE_KEY, token);
  window.dispatchEvent(new Event(JWT_CHANGE_EVENT));
}

async function refreshJwtToken(): Promise<string | null> {
  try {
    const { data, error } = await authClient.$fetch<{ token?: string }>("/token", {
      method: "GET",
    });

    if (error || !data?.token?.trim()) {
      return null;
    }

    const token = data.token;
    storeJwt(token);
    return token;
  } catch {
    return null;
  }
}

async function resolveJwtToken(): Promise<string | null> {
  const existing = sessionStorage.getItem(JWT_STORAGE_KEY)?.trim();
  if (existing) {
    return existing;
  }

  return refreshJwtToken();
}

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id");
  const sessionId = searchParams.get("session_id");

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [message, setMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const successReturnPath = (() => {
    const params = new URLSearchParams();
    if (orderId) {
      params.set("order_id", orderId);
    }
    if (sessionId) {
      params.set("session_id", sessionId);
    }
    const query = params.toString();
    return query ? `/payment/success?${query}` : "/payment/success";
  })();

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    async function fetchPaymentStatus(token: string) {
      return fetch(
        `${NEXT_PUBLIC_API_URL}/api/payments/order/${encodeURIComponent(orderId as string)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );
    }

    async function checkPayment() {
      if (!orderId || !/^[a-f\d]{24}$/i.test(orderId)) {
        setViewState("error");
        setMessage("The order reference is missing or invalid.");
        return;
      }

      let token = await resolveJwtToken();
      if (cancelled) return;

      if (!token) {
        setViewState("unauthorized");
        setMessage("Please sign in to verify your payment.");
        return;
      }

      setViewState("loading");
      setMessage("");

      let hasRetriedAfterUnauthorized = false;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        if (cancelled) return;

        try {
          let response = await fetchPaymentStatus(token);

          if (cancelled) return;

          if (response.status === 401 && !hasRetriedAfterUnauthorized) {
            hasRetriedAfterUnauthorized = true;
            const refreshedToken = await refreshJwtToken();
            if (cancelled) return;

            if (!refreshedToken) {
              setViewState("unauthorized");
              setMessage("Your session has expired. Please sign in again.");
              return;
            }

            token = refreshedToken;
            response = await fetchPaymentStatus(token);
            if (cancelled) return;
          }

          if (response.status === 401) {
            setViewState("unauthorized");
            setMessage("Your session has expired. Please sign in again.");
            return;
          }

          if (response.status === 404) {
            setViewState("error");
            setMessage("We couldn't find a payment record for this order.");
            return;
          }

          if (!response.ok) {
            throw new Error("Unable to retrieve payment status.");
          }

          const body: unknown = await response.json();

          if (
            typeof body !== "object" ||
            body === null ||
            !("success" in body) ||
            body.success !== true ||
            !("data" in body) ||
            typeof body.data !== "object" ||
            body.data === null ||
            !("status" in body.data)
          ) {
            throw new Error("The payment status response was invalid.");
          }

          const status = body.data.status as PaymentStatus;

          if (status === "paid") {
            setViewState("paid");
            return;
          }

          if (status === "failed") {
            setViewState("failed");
            return;
          }

          if (status === "expired") {
            setViewState("expired");
            return;
          }

          if (status !== "checkout_created") {
            throw new Error("Unknown payment status.");
          }

          if (attempt < MAX_ATTEMPTS) {
            setViewState("processing");

            await new Promise<void>((resolve) => {
              timeoutId = setTimeout(resolve, POLL_INTERVAL);
            });
          }
        } catch {
          if (cancelled) return;

          setViewState("error");
          setMessage(
            "We couldn't verify your payment right now. Please try again."
          );
          return;
        }
      }

      if (!cancelled) {
        setViewState("processing");
        setMessage(
          "Your payment is still being verified. Please check again shortly."
        );
      }
    }

    void checkPayment();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [orderId, retryKey]);

  const retry = () => {
    setRetryKey((previous) => previous + 1);
  };

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl items-center justify-center px-4 py-16">
      <div className="w-full rounded-2xl border border-border bg-white p-8 text-center shadow-sm sm:p-10">
        {viewState === "loading" && (
          <>
            <Loader2 className="mx-auto mb-5 size-12 animate-spin text-brand-green" />
            <h1 className="text-2xl font-semibold text-brand-ink">
              Verifying your payment
            </h1>
            <p className="mt-3 text-muted-foreground">
              Please wait while we confirm your payment.
            </p>
          </>
        )}

        {viewState === "processing" && (
          <>
            <Clock3 className="mx-auto mb-5 size-12 text-amber-500" />
            <h1 className="text-2xl font-semibold text-brand-ink">
              Payment is being processed
            </h1>
            <p className="mt-3 text-muted-foreground">
              {message ||
                "Your payment is not confirmed yet. We're waiting for the payment confirmation from Stripe."}
            </p>
            <button
              onClick={retry}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-green px-5 py-3 font-medium text-white hover:bg-brand-green-dark"
            >
              <RefreshCw className="size-4" />
              Check again
            </button>
          </>
        )}

        {viewState === "paid" && (
          <>
            <CheckCircle2 className="mx-auto mb-5 size-14 text-brand-green" />
            <h1 className="text-2xl font-semibold text-brand-ink">
              Payment successful!
            </h1>
            <p className="mt-3 text-muted-foreground">
              Your payment has been confirmed. Your harvest order is now
              confirmed.
            </p>
            <Link
              href="/"
              className="mt-7 inline-flex rounded-lg bg-brand-green px-6 py-3 font-medium text-white hover:bg-brand-green-dark"
            >
              Back to home
            </Link>
          </>
        )}

        {(viewState === "failed" || viewState === "expired") && (
          <>
            <AlertCircle className="mx-auto mb-5 size-14 text-destructive" />
            <h1 className="text-2xl font-semibold text-brand-ink">
              {viewState === "expired"
                ? "Checkout session expired"
                : "Payment unsuccessful"}
            </h1>
            <p className="mt-3 text-muted-foreground">
              {viewState === "expired"
                ? "Your Checkout session has expired. Your order remains unpaid."
                : "Your payment could not be completed. Your order remains unpaid."}
            </p>
            <Link
              href="/batches"
              className="mt-7 inline-flex rounded-lg bg-brand-green px-6 py-3 font-medium text-white hover:bg-brand-green-dark"
            >
              Browse harvests
            </Link>
          </>
        )}

        {viewState === "unauthorized" && (
          <>
            <AlertCircle className="mx-auto mb-5 size-12 text-amber-500" />
            <h1 className="text-2xl font-semibold text-brand-ink">
              Sign in required
            </h1>
            <p className="mt-3 text-muted-foreground">{message}</p>
            <Link
              href={`/login?next=${encodeURIComponent(successReturnPath)}`}
              className="mt-7 inline-flex rounded-lg bg-brand-green px-6 py-3 font-medium text-white hover:bg-brand-green-dark"
            >
              Sign in
            </Link>
          </>
        )}

        {viewState === "error" && (
          <>
            <AlertCircle className="mx-auto mb-5 size-12 text-destructive" />
            <h1 className="text-2xl font-semibold text-brand-ink">
              Unable to verify payment
            </h1>
            <p className="mt-3 text-muted-foreground">{message}</p>
            <button
              onClick={retry}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-green px-5 py-3 font-medium text-white hover:bg-brand-green-dark"
            >
              <RefreshCw className="size-4" />
              Try again
            </button>
          </>
        )}

        {orderId && (
          <p className="mt-8 break-all text-xs text-muted-foreground">
            Order reference: {orderId}
          </p>
        )}
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[65vh] items-center justify-center">
          <Loader2 className="size-8 animate-spin text-brand-green" />
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  );
}
