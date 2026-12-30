"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Leaf,
  Loader2,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Store,
  XCircle,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

type PaymentHistoryStatus = "paid" | "pending" | "failed" | "expired" | "cancelled" | "unpaid";

type PaymentHistoryRow = {
  orderId: string;
  transactionReference: string | null;
  cropName: string | null;
  cropImage: string | null;
  amount: number;
  currency: string;
  method: string | null;
  status: PaymentHistoryStatus;
  createdAt: string;
};

type Pagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
};

type Summary = {
  successfulCount: number;
  totalPaid: number;
  failedOrExpiredCount: number;
};

type LoadState = "loading" | "ready" | "error" | "unauthorized";

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";
const PAGE_SIZE = 10;
const PAYMENT_HISTORY_STATUSES: PaymentHistoryStatus[] = ["paid", "pending", "failed", "expired", "cancelled", "unpaid"];

function storeJwt(token: string) {
  sessionStorage.setItem(JWT_STORAGE_KEY, token);
  window.dispatchEvent(new Event(JWT_CHANGE_EVENT));
}

async function refreshJwtToken(): Promise<string | null> {
  try {
    const { data, error } = await authClient.$fetch<{ token?: string }>("/token", { method: "GET" });
    if (error || !data?.token?.trim()) return null;
    const token = data.token;
    storeJwt(token);
    return token;
  } catch {
    return null;
  }
}

async function resolveJwtToken(): Promise<string | null> {
  const existing = sessionStorage.getItem(JWT_STORAGE_KEY)?.trim();
  if (existing) return existing;
  return refreshJwtToken();
}

async function fetchJson(url: string, token: string): Promise<Response> {
  return fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

function formatBdt(value: number) {
  return `৳${new Intl.NumberFormat("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusLabel(status: PaymentHistoryStatus): "Paid" | "Pending" | "Failed" | "Expired" | "Cancelled" | "Unpaid" {
  if (status === "paid") return "Paid";
  if (status === "pending") return "Pending";
  if (status === "failed") return "Failed";
  if (status === "expired") return "Expired";
  if (status === "cancelled") return "Cancelled";
  return "Unpaid";
}

function statusClasses(status: PaymentHistoryStatus) {
  const label = statusLabel(status);
  if (label === "Paid") return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
  if (label === "Pending") return "bg-amber-50 text-amber-700 ring-amber-600/15";
  if (label === "Failed") return "bg-red-50 text-red-700 ring-red-600/15";
  if (label === "Expired") return "bg-stone-100 text-stone-600 ring-stone-500/15";
  if (label === "Cancelled") return "bg-orange-50 text-orange-700 ring-orange-600/15";
  return "bg-slate-100 text-slate-600 ring-slate-500/15";
}

function statusDotClasses(status: PaymentHistoryStatus) {
  const label = statusLabel(status);
  if (label === "Paid") return "bg-emerald-500";
  if (label === "Pending") return "bg-amber-500";
  if (label === "Failed") return "bg-red-500";
  if (label === "Expired") return "bg-stone-400";
  if (label === "Cancelled") return "bg-orange-500";
  return "bg-slate-400";
}

function isPaymentHistoryStatus(value: unknown): value is PaymentHistoryStatus {
  return typeof value === "string" && PAYMENT_HISTORY_STATUSES.includes(value as PaymentHistoryStatus);
}

function isPaymentHistoryRow(value: unknown): value is PaymentHistoryRow {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.orderId === "string" &&
    (v.transactionReference === null || typeof v.transactionReference === "string") &&
    (v.cropName === null || typeof v.cropName === "string") &&
    (v.cropImage === null || typeof v.cropImage === "string") &&
    typeof v.amount === "number" && Number.isFinite(v.amount) &&
    typeof v.currency === "string" &&
    (v.method === null || typeof v.method === "string") &&
    isPaymentHistoryStatus(v.status) &&
    typeof v.createdAt === "string" && !Number.isNaN(new Date(v.createdAt).getTime())
  );
}

function isPagination(value: unknown): value is Pagination {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.totalCount === "number" &&
    typeof v.currentPage === "number" &&
    typeof v.pageSize === "number" &&
    typeof v.totalPages === "number"
  );
}

function isSummary(value: unknown): value is Summary {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.successfulCount === "number" && Number.isFinite(v.successfulCount) &&
    typeof v.totalPaid === "number" && Number.isFinite(v.totalPaid) &&
    typeof v.failedOrExpiredCount === "number" && Number.isFinite(v.failedOrExpiredCount)
  );
}

export function BuyerPaymentHistory() {
  const [state, setState] = useState<LoadState>("loading");
  const [rows, setRows] = useState<PaymentHistoryRow[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState("loading");
      setErrorMessage("");

      try {
        const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", String(PAGE_SIZE));
        const url = `${base}/api/payments/history?${params.toString()}`;

        let token = await resolveJwtToken();
        if (!token) {
          if (!cancelled) {
            setState("unauthorized");
            setErrorMessage("Your session has expired. Please sign in again to view payment history.");
          }
          return;
        }

        let response = await fetchJson(url, token);
        if (response.status === 401) {
          const refreshed = await refreshJwtToken();
          if (!refreshed) {
            if (!cancelled) {
              setState("unauthorized");
              setErrorMessage("Your session has expired. Please sign in again to view payment history.");
            }
            return;
          }
          token = refreshed;
          response = await fetchJson(url, token);
          if (response.status === 401) {
            if (!cancelled) {
              setState("unauthorized");
              setErrorMessage("Your session has expired. Please sign in again to view payment history.");
            }
            return;
          }
        }

        if (!response.ok) {
          throw new Error("Failed to load payment history");
        }

        const body: unknown = await response.json();
        if (!body || typeof body !== "object" || (body as { success?: unknown }).success !== true) {
          throw new Error("Invalid payment history response");
        }

        const data = (body as { data?: unknown }).data;
        if (!data || typeof data !== "object") {
          throw new Error("Invalid payment history response");
        }

        const d = data as { payments?: unknown; pagination?: unknown; summary?: unknown };
        if (!Array.isArray(d.payments) || !d.payments.every(isPaymentHistoryRow) || !isPagination(d.pagination) || !isSummary(d.summary)) {
          throw new Error("Invalid payment history response");
        }

        if (cancelled) return;
        setRows(d.payments);
        setPagination(d.pagination);
        setSummary(d.summary);
        setState("ready");
      } catch {
        if (cancelled) return;
        setState("error");
        setErrorMessage("We couldn't load your payment history right now. Please try again.");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [page, retryKey]);

  const retry = () => setRetryKey((k) => k + 1);

  if (state === "loading" && !summary) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-3">
                  <div className="h-4 w-28 animate-pulse rounded bg-stone-100" />
                  <div className="h-8 w-20 animate-pulse rounded bg-stone-100" />
                  <div className="h-3 w-36 animate-pulse rounded bg-stone-100" />
                </div>
                <div className="size-11 animate-pulse rounded-xl bg-stone-100" />
              </div>
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
          <div className="border-b border-stone-100 px-6 py-5">
            <div className="h-5 w-40 animate-pulse rounded bg-stone-100" />
            <div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-stone-100" />
          </div>
          <div className="px-6 py-10">
            <div className="flex items-center gap-3 text-stone-500">
              <Loader2 className="size-5 animate-spin text-brand-green" aria-hidden="true" />
              <p className="text-sm">Loading payment history...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (state === "unauthorized") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertCircle className="size-7" />
          </div>
          <h2 className="mt-5 text-lg font-bold text-stone-900">Sign in required</h2>
          <p className="mt-2 text-sm leading-6 text-stone-500">{errorMessage}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={`/login?next=${encodeURIComponent("/dashboard/payments")}`} className="inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
              Sign in
            </Link>
            <button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">
              <RefreshCw className="size-4" aria-hidden="true" /> Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === "error" && !summary) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle className="size-7" />
          </div>
          <h2 className="mt-5 text-lg font-bold text-stone-900">Unable to load payment history</h2>
          <p className="mt-2 text-sm leading-6 text-stone-500">{errorMessage}</p>
          <button type="button" onClick={retry} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
            <RefreshCw className="size-4" aria-hidden="true" /> Try again
          </button>
        </div>
      </div>
    );
  }

  const safeSummary = summary ?? { successfulCount: 0, totalPaid: 0, failedOrExpiredCount: 0 };
  const showInitialEmpty = state === "ready" && rows.length === 0 && (pagination?.totalCount ?? 0) === 0;
  const showPageEmpty = state === "ready" && rows.length === 0 && (pagination?.totalCount ?? 0) > 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-stone-500">Successful payments</p>
              <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                {safeSummary.successfulCount}
              </p>
              <p className="mt-1 text-sm font-medium text-stone-700">
                {safeSummary.successfulCount === 1 ? "paid order" : "paid orders"}
              </p>
              <p className="mt-3 text-sm font-semibold text-brand-green">{formatBdt(safeSummary.totalPaid)} total paid</p>
            </div>
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700" aria-hidden="true">
              <BadgeCheck className="size-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-stone-500">Failed or Cancelled</p>
              <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                {safeSummary.failedOrExpiredCount}
              </p>
              <p className="mt-1 text-sm font-medium text-stone-700">
                {safeSummary.failedOrExpiredCount === 1 ? "order" : "orders"}
              </p>
              <p className="mt-3 text-sm font-medium text-stone-500">No money was taken.</p>
            </div>
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700" aria-hidden="true">
              <XCircle className="size-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-stone-500">Payment information</p>
              <p className="mt-3 text-base font-bold text-stone-900">Secure Stripe Checkout</p>
              <p className="mt-2 text-sm leading-6 text-stone-500">
                KrishiHaat uses secure Stripe Checkout to process payments. An order is marked as paid only after successful payment verification. KrishiHaat does not store customers&apos; card details.
              </p>
            </div>
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green" aria-hidden="true">
              <ShieldCheck className="size-5" />
            </div>
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-stone-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold text-stone-900">Transaction History</h2>
            <p className="mt-1 text-sm text-stone-500">
              A record of your orders and their payment status.
            </p>
          </div>
          {state === "loading" && summary ? (
            <div className="inline-flex items-center gap-2 text-sm text-stone-500">
              <Loader2 className="size-4 animate-spin text-brand-green" aria-hidden="true" />
              Updating...
            </div>
          ) : null}
        </div>

        {state === "error" && summary ? (
          <div className="border-b border-red-100 bg-red-50/60 px-5 py-3 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-red-700">{errorMessage}</p>
              <button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50">
                <RefreshCw className="size-4" aria-hidden="true" /> Retry
              </button>
            </div>
          </div>
        ) : null}

        {showInitialEmpty ? (
          <div className="px-5 py-14 text-center sm:px-6">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <ReceiptText className="size-8" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-lg font-bold text-stone-900">No orders yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
              When you place a harvest pre-order, your order and payment status will appear here.
            </p>
            <Link href="/batches" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-3 text-sm font-semibold text-white hover:bg-brand-green-dark">
              <Store className="size-4" aria-hidden="true" />
              Browse marketplace
            </Link>
          </div>
        ) : showPageEmpty ? (
          <div className="px-5 py-14 text-center sm:px-6">
            <h3 className="text-lg font-bold text-stone-900">No records on this page</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
              This page doesn&apos;t have any orders. Try going back to the first page.
            </p>
            <button type="button" onClick={() => setPage(1)} className="mt-6 inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">
              Go to first page
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="px-6 py-4">Crop</th>
                    <th className="px-4 py-4">Amount</th>
                    <th className="px-4 py-4">Transaction ID</th>
                    <th className="px-4 py-4">Method</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-6 py-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {rows.map((row) => (
                    <tr key={row.orderId} className="transition-colors hover:bg-stone-50/60">
                      <td className="px-6 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="relative size-11 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                            {row.cropImage ? (
                              <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={row.cropImage}
                                  alt={row.cropName ?? "Crop"}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                    const fallback = e.currentTarget.nextElementSibling;
                                    if (fallback instanceof HTMLElement) fallback.style.display = "flex";
                                  }}
                                />
                                <div className="absolute inset-0 hidden items-center justify-center bg-brand-green/5 text-brand-green" aria-hidden="true">
                                  <Leaf className="size-5" />
                                </div>
                              </>
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-brand-green/5 text-brand-green" aria-hidden="true">
                                <Leaf className="size-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate font-semibold text-stone-800" title={row.cropName ?? "Unknown crop"}>
                              {row.cropName ?? "Unknown crop"}
                            </p>
                            <p className="mt-0.5 text-xs text-stone-400">Harvest pre-order</p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-stone-800">
                        {formatBdt(row.amount)}
                      </td>
                      <td className="px-4 py-4">
                        {row.transactionReference ? (
                          <span className="inline-flex rounded-md bg-stone-100 px-2 py-1 font-mono text-xs font-medium text-stone-700" title={row.transactionReference}>
                            {row.transactionReference}
                          </span>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-stone-600">
                        {row.method?.trim() ? row.method.trim() : "N/A"}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses(row.status)}`}>
                          <span className={`size-1.5 rounded-full ${statusDotClasses(row.status)}`} aria-hidden="true" />
                          {statusLabel(row.status)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-stone-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="size-3.5 text-stone-400" aria-hidden="true" />
                          {formatDate(row.createdAt)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 ? (
              <div className="flex flex-col gap-3 border-t border-stone-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-sm text-stone-500">
                  Showing <span className="font-medium text-stone-700">{(pagination.currentPage - 1) * pagination.pageSize + 1}</span> to{" "}
                  <span className="font-medium text-stone-700">{Math.min(pagination.currentPage * pagination.pageSize, pagination.totalCount)}</span> of{" "}
                  <span className="font-medium text-stone-700">{pagination.totalCount}</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={pagination.currentPage <= 1}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                    Previous
                  </button>
                  <span className="px-2 text-sm text-stone-500">
                    Page <span className="font-semibold text-stone-800">{pagination.currentPage}</span> of <span className="font-semibold text-stone-800">{pagination.totalPages}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={pagination.currentPage >= pagination.totalPages}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
