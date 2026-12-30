
"use client";

import { useEffect, useState } from "react";
import type { ComponentType } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Loader2,
  Package,
  RefreshCw,
  Scale,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
  UserRound,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

type OrderStatus =
  | "pending"
  | "confirmed"
  | "dispatched"
  | "delivered"
  | "failed"
  | "cancelled";

type PaymentStatus = "unpaid" | "paid" | "refund_pending";

type RecentOrder = {
  _id: string;
  batchTitle: string;
  cropName: string;
  quantityKg: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
};

type OrderSummary = {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalAmountPaid: number;
};

type OrderCounts = {
  all: number;
  pending: number;
  confirmed: number;
  dispatched: number;
  delivered: number;
  cancelled: number;
  failed: number;
};

type LoadState = "loading" | "ready" | "error" | "unauthorized";

const NEXT_PUBLIC_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const ORDERS_PAGE_SIZE = 100;
const SUCCESSFUL_ORDER_STATUSES = new Set<OrderStatus>([
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
]);

const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";

const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  "unpaid",
  "paid",
  "refund_pending",
];

function storeJwt(token: string) {
  sessionStorage.setItem(JWT_STORAGE_KEY, token);
  window.dispatchEvent(new Event(JWT_CHANGE_EVENT));
}

async function refreshJwtToken(): Promise<string | null> {
  try {
    const { data, error } = await authClient.$fetch<{ token?: string }>(
      "/token",
      {
        method: "GET",
      }
    );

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

function formatBdt(value: number) {
  return `৳${new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusLabel(status: OrderStatus) {
  const labels: Record<OrderStatus, string> = {
    pending: "Pending",
    confirmed: "Confirmed",
    dispatched: "Dispatched",
    delivered: "Delivered",
    failed: "Failed",
    cancelled: "Cancelled",
  };

  return labels[status];
}

function statusClasses(status: OrderStatus) {
  const classes: Record<OrderStatus, string> = {
    pending: "bg-amber-50 text-amber-700 ring-amber-600/15",
    confirmed: "bg-blue-50 text-blue-700 ring-blue-600/15",
    dispatched: "bg-indigo-50 text-indigo-700 ring-indigo-600/15",
    delivered: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    failed: "bg-red-50 text-red-700 ring-red-600/15",
    cancelled: "bg-stone-100 text-stone-600 ring-stone-500/15",
  };

  return classes[status];
}

function paymentStatusLabel(status: PaymentStatus) {
  const labels: Record<PaymentStatus, string> = {
    paid: "Paid",
    unpaid: "Unpaid",
    refund_pending: "Refund pending",
  };

  return labels[status];
}

function paymentStatusClasses(status: PaymentStatus) {
  const classes: Record<PaymentStatus, string> = {
    paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    unpaid: "bg-stone-100 text-stone-600 ring-stone-500/15",
    refund_pending: "bg-amber-50 text-amber-700 ring-amber-600/15",
  };

  return classes[status];
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" &&
    ORDER_STATUSES.includes(value as OrderStatus)
  );
}

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return (
    typeof value === "string" &&
    PAYMENT_STATUSES.includes(value as PaymentStatus)
  );
}

function isOrderSummary(value: unknown): value is OrderSummary {
  if (!value || typeof value !== "object") {
    return false;
  }

  const v = value as Record<string, unknown>;

  return (
    typeof v.totalOrders === "number" &&
    Number.isFinite(v.totalOrders) &&
    v.totalOrders >= 0 &&
    Number.isInteger(v.totalOrders) &&
    typeof v.pendingOrders === "number" &&
    Number.isFinite(v.pendingOrders) &&
    v.pendingOrders >= 0 &&
    Number.isInteger(v.pendingOrders) &&
    typeof v.completedOrders === "number" &&
    Number.isFinite(v.completedOrders) &&
    v.completedOrders >= 0 &&
    Number.isInteger(v.completedOrders) &&
    typeof v.totalAmountPaid === "number" &&
    Number.isFinite(v.totalAmountPaid) &&
    v.totalAmountPaid >= 0
  );
}

function isRecentOrder(value: unknown): value is RecentOrder {
  if (!value || typeof value !== "object") {
    return false;
  }

  const v = value as Record<string, unknown>;

  return (
    typeof v._id === "string" &&
    typeof v.batchTitle === "string" &&
    typeof v.cropName === "string" &&
    typeof v.quantityKg === "number" &&
    Number.isFinite(v.quantityKg) &&
    v.quantityKg > 0 &&
    typeof v.totalAmount === "number" &&
    Number.isFinite(v.totalAmount) &&
    v.totalAmount >= 0 &&
    isOrderStatus(v.status) &&
    isPaymentStatus(v.paymentStatus) &&
    typeof v.createdAt === "string" &&
    !Number.isNaN(new Date(v.createdAt).getTime())
  );
}

function isOrderCounts(value: unknown): value is OrderCounts {
  if (!value || typeof value !== "object") {
    return false;
  }

  const v = value as Record<string, unknown>;
  const keys: (keyof OrderCounts)[] = [
    "all",
    "pending",
    "confirmed",
    "dispatched",
    "delivered",
    "cancelled",
    "failed",
  ];

  return keys.every(
    (key) =>
      typeof v[key] === "number" &&
      Number.isFinite(v[key] as number) &&
      (v[key] as number) >= 0
  );
}

async function fetchJson(
  url: string,
  token: string
): Promise<Response> {
  return fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
}

async function fetchJsonWithAuthRetry(
  url: string
): Promise<{ unauthorized: true } | { unauthorized: false; response: Response }> {
  let token = await resolveJwtToken();

  if (!token) {
    return { unauthorized: true };
  }

  let response = await fetchJson(url, token);

  if (response.status === 401) {
    const refreshed = await refreshJwtToken();

    if (!refreshed) {
      return { unauthorized: true };
    }

    token = refreshed;
    response = await fetchJson(url, token);

    if (response.status === 401) {
      return { unauthorized: true };
    }
  }

  return { unauthorized: false, response };
}

async function fetchDashboardData(): Promise<
  | { unauthorized: true }
  | {
      unauthorized: false;
      summaryResponse: Response;
      ordersResponse: Response;
      base: string;
    }
> {
  const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");

  const summaryUrl = `${base}/api/orders/summary`;
  const ordersUrl = `${base}/api/orders?limit=${ORDERS_PAGE_SIZE}&sort=newest&page=1`;

  const [summaryResult, ordersResult] = await Promise.all([
    fetchJsonWithAuthRetry(summaryUrl),
    fetchJsonWithAuthRetry(ordersUrl),
  ]);

  if (summaryResult.unauthorized || ordersResult.unauthorized) {
    return { unauthorized: true };
  }

  return {
    unauthorized: false,
    summaryResponse: summaryResult.response,
    ordersResponse: ordersResult.response,
    base,
  };
}

type StatCardProps = {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  iconClassName: string;
  description: string;
};

function StatCard({
  label,
  value,
  icon: Icon,
  iconClassName,
  description,
}: StatCardProps) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-stone-500">
            {label}
          </p>

          <p className="mt-3 break-words text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            {value}
          </p>

          <p className="mt-2 text-xs leading-5 text-stone-400">
            {description}
          </p>
        </div>

        <div
          className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}
          aria-hidden="true"
        >
          <Icon className="size-5" />
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-brand-green/70 transition-transform duration-300 group-hover:scale-x-100" />
    </div>
  );
}

function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 border-b border-stone-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
      <div>
        <h2 className="text-base font-bold text-stone-900">
          {title}
        </h2>

        <p className="mt-1 text-sm text-stone-500">
          {description}
        </p>
      </div>

      {action}
    </div>
  );
}

export function BuyerOverview() {
  const [state, setState] = useState<LoadState>("loading");
  const [summary, setSummary] = useState<OrderSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [activeOrders, setActiveOrders] = useState(0);
  const [totalKgPurchased, setTotalKgPurchased] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState("loading");
      setErrorMessage("");

      try {
        const result = await fetchDashboardData();

        if (cancelled) return;

        if (result.unauthorized) {
          setState("unauthorized");
          setErrorMessage(
            "Your session has expired. Please sign in again to view your dashboard."
          );
          return;
        }

        const { summaryResponse, ordersResponse, base } = result;

        if (!summaryResponse.ok || !ordersResponse.ok) {
          throw new Error("Failed to load dashboard data");
        }

        const summaryBody: unknown = await summaryResponse.json();
        const ordersBody: unknown = await ordersResponse.json();

        if (
          !summaryBody ||
          typeof summaryBody !== "object" ||
          (summaryBody as { success?: unknown }).success !== true ||
          !isOrderSummary((summaryBody as { data?: unknown }).data)
        ) {
          throw new Error("Invalid summary response");
        }

        const ordersData =
          (ordersBody as { success?: unknown })?.success === true
            ? (ordersBody as { data?: unknown }).data
            : null;

        if (
          !ordersData ||
          typeof ordersData !== "object" ||
          !Array.isArray((ordersData as { orders?: unknown }).orders) ||
          !(ordersData as { orders: unknown[] }).orders.every(isRecentOrder) ||
          !isOrderCounts((ordersData as { counts?: unknown }).counts)
        ) {
          throw new Error("Invalid orders response");
        }

        const parsedOrders = (ordersData as { orders: RecentOrder[] }).orders;
        const counts = (ordersData as { counts: OrderCounts }).counts;
        const pagination = (ordersData as { pagination?: unknown }).pagination;
        const totalPages =
          pagination &&
          typeof pagination === "object" &&
          typeof (pagination as { totalPages?: unknown }).totalPages === "number"
            ? ((pagination as { totalPages: number }).totalPages)
            : 1;

        let kgPurchased = 0;
        for (const order of parsedOrders) {
          if (SUCCESSFUL_ORDER_STATUSES.has(order.status)) {
            kgPurchased += order.quantityKg;
          }
        }

        if (totalPages > 1) {
          for (let page = 2; page <= totalPages; page += 1) {
            const pageResult = await fetchJsonWithAuthRetry(
              `${base}/api/orders?limit=${ORDERS_PAGE_SIZE}&sort=newest&page=${page}`
            );

            if (cancelled) return;

            if (pageResult.unauthorized) {
              setState("unauthorized");
              setErrorMessage(
                "Your session has expired. Please sign in again to view your dashboard."
              );
              return;
            }

            if (!pageResult.response.ok) {
              throw new Error("Failed to load dashboard data");
            }

            const pageBody: unknown = await pageResult.response.json();
            const pageOrders =
              (pageBody as { success?: unknown })?.success === true &&
              Array.isArray(
                (pageBody as { data?: { orders?: unknown } })?.data?.orders
              )
                ? ((pageBody as { data: { orders: unknown[] } }).data.orders)
                : null;

            if (!pageOrders || !pageOrders.every(isRecentOrder)) {
              throw new Error("Invalid orders response");
            }

            for (const order of pageOrders) {
              if (SUCCESSFUL_ORDER_STATUSES.has(order.status)) {
                kgPurchased += order.quantityKg;
              }
            }
          }
        }

        if (cancelled) return;

        setSummary((summaryBody as { data: OrderSummary }).data);
        setRecentOrders(parsedOrders.slice(0, 5));
        setActiveOrders(counts.confirmed + counts.dispatched);
        setTotalKgPurchased(Math.round(kgPurchased * 100) / 100);
        setState("ready");
      } catch {
        if (cancelled) return;

        setState("error");
        setErrorMessage(
          "We couldn't load your dashboard right now. Please try again."
        );
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const retry = () => {
    setRetryKey((key) => key + 1);
  };

  if (state === "loading") {
    return (
      <div
        className="space-y-6"
        aria-busy="true"
        aria-live="polite"
      >
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
            >
              <div className="flex justify-between gap-4">
                <div className="flex-1 space-y-3">
                  <div className="h-4 w-28 animate-pulse rounded bg-stone-100" />
                  <div className="h-8 w-20 animate-pulse rounded bg-stone-100" />
                  <div className="h-3 w-32 animate-pulse rounded bg-stone-100" />
                </div>

                <div className="size-11 animate-pulse rounded-xl bg-stone-100" />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-6 text-stone-500">
          <Loader2 className="size-5 animate-spin text-brand-green" />
          <p className="text-sm">Loading your dashboard...</p>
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

          <h2 className="mt-5 text-lg font-bold text-stone-900">
            Sign in required
          </h2>

          <p className="mt-2 text-sm leading-6 text-stone-500">
            {errorMessage}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/login?next=${encodeURIComponent("/dashboard")}`}
              className="inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-green-dark"
            >
              Sign in
            </Link>

            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
            >
              <RefreshCw className="size-4" />
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === "error" || !summary) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle className="size-7" />
          </div>

          <h2 className="mt-5 text-lg font-bold text-stone-900">
            Unable to load dashboard
          </h2>

          <p className="mt-2 text-sm leading-6 text-stone-500">
            {errorMessage}
          </p>

          <button
            type="button"
            onClick={retry}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-green-dark"
          >
            <RefreshCw className="size-4" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-7">
      {/* Overview heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-stone-900">
            Account overview
          </h2>

          <p className="mt-1 text-sm text-stone-500">
            Track your orders and payment activity at a glance.
          </p>
        </div>

        <Link
          href="/batches"
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-brand-green px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-brand-green-dark hover:shadow-md"
        >
          <Store className="size-4" aria-hidden="true" />
          Explore harvests
        </Link>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          label="Total orders"
          value={String(summary.totalOrders)}
          icon={Package}
          iconClassName="bg-brand-green/10 text-brand-green"
          description="All your harvest pre-orders"
        />

        <StatCard
          label="Pending orders"
          value={String(summary.pendingOrders)}
          icon={Clock3}
          iconClassName="bg-amber-50 text-amber-700"
          description="Awaiting confirmation"
        />

        <StatCard
          label="Completed orders"
          value={String(summary.completedOrders)}
          icon={CheckCircle2}
          iconClassName="bg-emerald-50 text-emerald-700"
          description="Successfully delivered"
        />

        <StatCard
          label="Total amount paid"
          value={formatBdt(summary.totalAmountPaid)}
          icon={Banknote}
          iconClassName="bg-brand-gold/15 text-brand-ink"
          description="Across all paid orders"
        />

        <StatCard
          label="Active orders"
          value={String(activeOrders)}
          icon={Truck}
          iconClassName="bg-blue-50 text-blue-700"
          description="Confirmed or dispatched"
        />

        <StatCard
          label="Total kg purchased"
          value={`${new Intl.NumberFormat("en-BD", {
            maximumFractionDigits: 2,
          }).format(totalKgPurchased)} kg`}
          icon={Scale}
          iconClassName="bg-brand-green/10 text-brand-green"
          description="Across successful orders"
        />
      </div>

      {/* Recent orders */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <SectionHeading
          title="Recent orders"
          description="A quick look at your latest five pre-orders."
          action={
            <Link
              href="/dashboard/orders"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green transition-colors hover:text-brand-green-dark"
            >
              View all
              <ArrowRight className="size-4" />
            </Link>
          }
        />

        {recentOrders.length === 0 ? (
          <div className="px-5 py-12 text-center sm:px-6">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <ShoppingBag className="size-7" />
            </div>

            <h3 className="mt-4 text-base font-bold text-stone-900">
              No orders yet
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-stone-500">
              Your harvest pre-orders will appear here once you
              place your first order.
            </p>

            <Link
              href="/batches"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-green-dark"
            >
              <Store className="size-4" />
              Browse marketplace
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  <th className="px-6 py-4">Order details</th>
                  <th className="px-4 py-4">Date</th>
                  <th className="px-4 py-4">Quantity</th>
                  <th className="px-4 py-4">Total</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-6 py-4">Payment</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-stone-100">
                {recentOrders.map((order) => (
                  <tr
                    key={order._id}
                    className="transition-colors hover:bg-stone-50/70"
                  >
                    <td className="px-6 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-green/5 text-brand-green">
                          <Package className="size-5" />
                        </div>

                        <div className="min-w-0">
                          <p className="font-semibold text-stone-800">
                            {order.cropName}
                          </p>

                          <p
                            className="mt-0.5 max-w-[190px] truncate text-xs text-stone-400"
                            title={order.batchTitle}
                          >
                            {order.batchTitle}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-stone-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="size-3.5 text-stone-400" />
                        {formatDate(order.createdAt)}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 font-medium text-stone-600">
                      {new Intl.NumberFormat("en-BD", {
                        maximumFractionDigits: 2,
                      }).format(order.quantityKg)}{" "}
                      kg
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 font-semibold text-stone-800">
                      {formatBdt(order.totalAmount)}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses(
                          order.status
                        )}`}
                      >
                        {statusLabel(order.status)}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${paymentStatusClasses(
                          order.paymentStatus
                        )}`}
                      >
                        {paymentStatusLabel(order.paymentStatus)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {recentOrders.length > 0 && (
          <div className="border-t border-stone-100 px-6 py-3.5">
            <Link
              href="/dashboard/orders"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-green hover:text-brand-green-dark"
            >
              See all your orders
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* Quick links */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-bold text-stone-900">Quick links</h2>
          <p className="mt-1 text-sm text-stone-500">Jump to common buyer actions.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Link
            href="/batches"
            className="group flex items-center gap-3 rounded-xl border border-stone-200 p-4 transition-colors hover:border-brand-green/20 hover:bg-brand-green/[0.03]"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
              <Store className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-stone-800">Marketplace</span>
              <span className="block text-xs text-stone-500">Browse harvest batches</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>

          <Link
            href="/dashboard/orders"
            className="group flex items-center gap-3 rounded-xl border border-stone-200 p-4 transition-colors hover:border-brand-green/20 hover:bg-brand-green/[0.03]"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <ShoppingBag className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-stone-800">My Orders</span>
              <span className="block text-xs text-stone-500">Track your pre-orders</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>

          <Link
            href="/dashboard/payments"
            className="group flex items-center gap-3 rounded-xl border border-stone-200 p-4 transition-colors hover:border-brand-green/20 hover:bg-brand-green/[0.03]"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <CreditCard className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-stone-800">Payment History</span>
              <span className="block text-xs text-stone-500">Review payment status</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>

          <Link
            href="/dashboard/profile"
            className="group flex items-center gap-3 rounded-xl border border-stone-200 p-4 transition-colors hover:border-brand-green/20 hover:bg-brand-green/[0.03]"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <UserRound className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-stone-800">Profile</span>
              <span className="block text-xs text-stone-500">View account details</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Marketplace promotional section */}
      <section className="relative overflow-hidden rounded-2xl bg-brand-green px-6 py-7 text-white shadow-sm sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full border-[35px] border-white/[0.05]" />
        <div className="pointer-events-none absolute -bottom-24 right-48 size-48 rounded-full bg-brand-gold/10 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90">
              <TrendingUp className="size-3.5" />
              Discover more
            </div>

            <h2 className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
              Fresh harvests, straight from the source.
            </h2>

            <p className="mt-2 text-sm leading-6 text-white/75">
              Explore upcoming harvests and connect with verified
              farmers through KrishiHaat.
            </p>
          </div>

          <Link
            href="/batches"
            className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-green shadow-sm transition-all hover:bg-brand-gold hover:text-brand-ink"
          >
            Explore marketplace
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
