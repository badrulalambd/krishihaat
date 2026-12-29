"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Package,
  RefreshCw,
  Scale,
  ShoppingBag,
  Truck,
} from "lucide-react";
import {
  NEXT_PUBLIC_API_URL,
  fetchWithAuth,
  isPlainObject,
} from "@/lib/api-auth";

type OrderStatus = "pending" | "confirmed" | "dispatched" | "delivered" | "failed" | "cancelled";
type PaymentStatus = "unpaid" | "paid" | "refund_pending";
type BatchStatus = "open" | "dispatched" | "delivered" | "cancelled";
type LoadState = "loading" | "ready" | "error" | "unauthorized" | "not_found";

type BatchInfo = {
  batchId: string;
  title: string;
  cropName: string;
  category: string;
  harvestDate: string;
  totalKg: number;
  availableKg: number;
  reservedKg: number;
  status: BatchStatus;
};

type BatchOrder = {
  _id: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  deliveryAddress: string;
  deliveryDistrict: string;
  quantityKg: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
};

type BatchStats = {
  totalOrders: number;
  failedOrders: number;
  cancelledOrders: number;
  kgSold: number;
  revenue: number;
  totalKg: number;
  availableKg: number;
  reservedKg: number;
};

type Pagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
};

const PAGE_SIZE = 10;
const ORDER_STATUSES = new Set<string>([
  "pending",
  "confirmed",
  "dispatched",
  "delivered",
  "failed",
  "cancelled",
]);
const PAYMENT_STATUSES = new Set<string>(["unpaid", "paid", "refund_pending"]);
const BATCH_STATUSES = new Set<string>(["open", "dispatched", "delivered", "cancelled"]);

function formatKg(value: number) {
  return new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(
    Number.isFinite(value) ? value : 0
  );
}

function formatBdt(value: number) {
  return `৳${new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(
    Number.isFinite(value) ? value : 0
  )}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function asCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function isBatchInfo(value: unknown): value is BatchInfo {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.batchId === "string" &&
    typeof value.title === "string" &&
    typeof value.status === "string" &&
    BATCH_STATUSES.has(value.status)
  );
}

function isBatchOrder(value: unknown): value is BatchOrder {
  if (!isPlainObject(value)) return false;
  return (
    typeof value._id === "string" &&
    typeof value.buyerName === "string" &&
    typeof value.buyerEmail === "string" &&
    typeof value.buyerPhone === "string" &&
    typeof value.deliveryAddress === "string" &&
    typeof value.quantityKg === "number" &&
    typeof value.totalAmount === "number" &&
    typeof value.status === "string" &&
    ORDER_STATUSES.has(value.status) &&
    typeof value.paymentStatus === "string" &&
    PAYMENT_STATUSES.has(value.paymentStatus)
  );
}

function isStats(value: unknown): value is BatchStats {
  return isPlainObject(value);
}

function isPagination(value: unknown): value is Pagination {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.totalCount === "number" &&
    typeof value.currentPage === "number" &&
    typeof value.pageSize === "number" &&
    typeof value.totalPages === "number"
  );
}

function orderStatusLabel(status: OrderStatus) {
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

function orderStatusClasses(status: OrderStatus) {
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
  if (status === "paid") return "Paid";
  if (status === "refund_pending") return "Refund Pending";
  return "Unpaid";
}

function paymentStatusClasses(status: PaymentStatus) {
  if (status === "paid") return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
  if (status === "refund_pending") return "bg-amber-50 text-amber-700 ring-amber-600/15";
  return "bg-stone-100 text-stone-600 ring-stone-500/15";
}

function batchStatusLabel(status: BatchStatus) {
  const labels: Record<BatchStatus, string> = {
    open: "Open",
    dispatched: "Dispatched",
    delivered: "Delivered",
    cancelled: "Cancelled",
  };
  return labels[status];
}

export function OperatorBatchOrders({ batchId }: { batchId: string }) {
  const [state, setState] = useState<LoadState>("loading");
  const [batch, setBatch] = useState<BatchInfo | null>(null);
  const [orders, setOrders] = useState<BatchOrder[]>([]);
  const [stats, setStats] = useState<BatchStats | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState("loading");

      try {
        const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
          sort: "newest",
        });

        const { response, unauthorized } = await fetchWithAuth(
          `${base}/api/orders/operator/batch/${encodeURIComponent(batchId)}?${params.toString()}`,
          { method: "GET" }
        );

        if (unauthorized || !response) {
          if (!cancelled) setState("unauthorized");
          return;
        }

        if (response.status === 404) {
          if (!cancelled) setState("not_found");
          return;
        }

        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || !isPlainObject(body) || body.success !== true || !isPlainObject(body.data)) {
          throw new Error("Invalid batch orders response");
        }

        const data = body.data;
        if (
          !isBatchInfo(data.batch) ||
          !Array.isArray(data.orders) ||
          !data.orders.every(isBatchOrder) ||
          !isStats(data.stats) ||
          !isPagination(data.pagination)
        ) {
          throw new Error("Invalid batch orders response");
        }

        if (cancelled) return;
        setBatch({
          batchId: data.batch.batchId,
          title: data.batch.title,
          cropName: asString(data.batch.cropName),
          category: asString(data.batch.category),
          harvestDate: asString(data.batch.harvestDate),
          totalKg: asCount(data.batch.totalKg),
          availableKg: asCount(data.batch.availableKg),
          reservedKg: asCount(data.batch.reservedKg),
          status: data.batch.status,
        });
        setOrders(data.orders);
        setStats({
          totalOrders: asCount(data.stats.totalOrders),
          failedOrders: asCount(data.stats.failedOrders),
          cancelledOrders: asCount(data.stats.cancelledOrders),
          kgSold: asCount(data.stats.kgSold),
          revenue: asCount(data.stats.revenue),
          totalKg: asCount(data.stats.totalKg),
          availableKg: asCount(data.stats.availableKg),
          reservedKg: asCount(data.stats.reservedKg),
        });
        setPagination(data.pagination);
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [batchId, page, retryKey]);

  const retry = () => setRetryKey((key) => key + 1);

  if (state === "not_found" || state === "unauthorized") {
    return (
      <div className="space-y-5">
        <Link
          href="/operator/dashboard/batches"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-green hover:text-brand-green-dark"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to My Batches
        </Link>
        <section className="rounded-xl border border-stone-200/80 bg-white px-6 py-12 text-center shadow-sm">
          <AlertCircle className="mx-auto size-7 text-amber-600" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-bold text-stone-900">
            {state === "not_found" ? "Batch not found" : "Sign in required"}
          </h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-500">
            {state === "not_found"
              ? "This batch does not exist or you do not have permission to view it."
              : "Your session has expired. Please sign in again to view batch orders."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link
              href="/operator/dashboard/batches"
              className="inline-flex items-center rounded-lg bg-brand-green px-4 py-2 text-sm font-semibold text-white hover:bg-brand-green-dark"
            >
              Back to My Batches
            </Link>
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
            >
              <RefreshCw className="size-4" /> Try again
            </button>
          </div>
        </section>
      </div>
    );
  }

  const kgLeft = Math.max(
    0,
    (stats?.availableKg ?? batch?.availableKg ?? 0) - (stats?.reservedKg ?? batch?.reservedKg ?? 0)
  );

  return (
    <div className="space-y-5">
      <Link
        href="/operator/dashboard/batches"
        className="inline-flex items-center gap-2 text-sm font-semibold text-brand-green hover:text-brand-green-dark"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to My Batches
      </Link>

      {state === "loading" && !batch ? (
        <>
          <div className="space-y-2">
            <div className="h-7 w-64 animate-pulse rounded bg-stone-100" />
            <div className="h-4 w-48 animate-pulse rounded bg-stone-100" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl border border-stone-200/80 bg-white" />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-xl border border-stone-200/80 bg-white" />
        </>
      ) : (
        <>
          {batch ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-stone-900">{batch.title}</h1>
                <p className="mt-1 text-sm text-stone-500">
                  {batch.category || batch.cropName}
                  {batch.cropName && batch.category ? ` · ${batch.cropName}` : ""}
                  {batch.harvestDate ? ` · Harvest ${formatDate(batch.harvestDate)}` : ""}
                </p>
              </div>
              <span className="inline-flex rounded-full bg-brand-green/10 px-2.5 py-1 text-[11px] font-semibold text-brand-green ring-1 ring-inset ring-brand-green/20">
                {batchStatusLabel(batch.status)}
              </span>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <section className="rounded-xl border border-stone-200/80 bg-white px-4 py-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-stone-500">Orders</p>
                <ShoppingBag className="size-4 text-brand-green" aria-hidden="true" />
              </div>
              <p className="mt-2 text-lg font-bold text-stone-900">
                Orders: {stats?.totalOrders ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                {stats?.failedOrders ?? 0} failed · {stats?.cancelledOrders ?? 0} cancelled
              </p>
            </section>

            <section className="rounded-xl border border-stone-200/80 bg-white px-4 py-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-stone-500">Kg Sold</p>
                <Truck className="size-4 text-brand-green" aria-hidden="true" />
              </div>
              <p className="mt-2 text-lg font-bold text-stone-900">
                {formatKg(stats?.kgSold ?? 0)} kg
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">From paid orders only</p>
            </section>

            <section className="rounded-xl border border-stone-200/80 bg-white px-4 py-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-stone-500">Kg Left</p>
                <Scale className="size-4 text-brand-green" aria-hidden="true" />
              </div>
              <p className="mt-2 text-lg font-bold text-stone-900">
                {formatKg(kgLeft)} kg left of {formatKg(stats?.totalKg ?? batch?.totalKg ?? 0)} kg
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                {formatKg(stats?.availableKg ?? batch?.availableKg ?? 0)} kg available ·{" "}
                {formatKg(stats?.reservedKg ?? batch?.reservedKg ?? 0)} kg reserved
              </p>
            </section>

            <section className="rounded-xl border border-stone-200/80 bg-white px-4 py-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-stone-500">Revenue</p>
                <CreditCard className="size-4 text-brand-green" aria-hidden="true" />
              </div>
              <p className="mt-2 text-lg font-bold text-brand-green">
                {formatBdt(stats?.revenue ?? 0)}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">Paid orders only</p>
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-sm">
            {state === "error" ? (
              <div className="px-5 py-12 text-center">
                <AlertCircle className="mx-auto size-7 text-red-500" aria-hidden="true" />
                <h2 className="mt-3 text-base font-bold text-stone-900">Unable to load orders</h2>
                <p className="mt-1 text-sm text-stone-500">
                  We couldn&apos;t load this batch&apos;s orders right now. Please try again.
                </p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-green px-4 py-2 text-sm font-semibold text-white hover:bg-brand-green-dark"
                >
                  <RefreshCw className="size-4" /> Try again
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-sm">
                    <thead>
                      <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                        <th className="px-5 py-3 font-semibold">Buyer</th>
                        <th className="px-4 py-3 font-semibold">Phone</th>
                        <th className="px-4 py-3 font-semibold">Delivery</th>
                        <th className="px-4 py-3 font-semibold">Kg</th>
                        <th className="px-4 py-3 font-semibold">Amount</th>
                        <th className="px-4 py-3 font-semibold">Order</th>
                        <th className="px-5 py-3 font-semibold">Payment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {state === "loading"
                        ? Array.from({ length: 5 }).map((_, index) => (
                            <tr key={index} aria-hidden="true">
                              <td className="px-5 py-3.5">
                                <div className="space-y-2">
                                  <div className="h-3.5 w-28 animate-pulse rounded bg-stone-100" />
                                  <div className="h-2.5 w-36 animate-pulse rounded bg-stone-100" />
                                </div>
                              </td>
                              <td className="px-4 py-3.5"><div className="h-3.5 w-24 animate-pulse rounded bg-stone-100" /></td>
                              <td className="px-4 py-3.5"><div className="h-3.5 w-40 animate-pulse rounded bg-stone-100" /></td>
                              <td className="px-4 py-3.5"><div className="h-3.5 w-12 animate-pulse rounded bg-stone-100" /></td>
                              <td className="px-4 py-3.5"><div className="h-3.5 w-20 animate-pulse rounded bg-stone-100" /></td>
                              <td className="px-4 py-3.5"><div className="h-5 w-20 animate-pulse rounded-full bg-stone-100" /></td>
                              <td className="px-5 py-3.5"><div className="h-5 w-16 animate-pulse rounded-full bg-stone-100" /></td>
                            </tr>
                          ))
                        : orders.map((order) => (
                            <tr key={order._id} className="transition-colors hover:bg-stone-50/60">
                              <td className="px-5 py-3.5">
                                <p className="text-[13px] font-semibold text-stone-800">
                                  {order.buyerName}
                                </p>
                                <p className="mt-0.5 text-[11px] text-stone-400">
                                  {order.buyerEmail}
                                </p>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-stone-600">
                                {order.buyerPhone}
                              </td>
                              <td className="px-4 py-3.5 text-[13px] text-stone-600">
                                <p className="max-w-[220px] truncate" title={order.deliveryAddress}>
                                  {order.deliveryAddress}
                                </p>
                                {order.deliveryDistrict ? (
                                  <p className="mt-0.5 text-[11px] text-stone-400">
                                    {order.deliveryDistrict}
                                  </p>
                                ) : null}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-[13px] font-medium text-stone-700">
                                {formatKg(order.quantityKg)} kg
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-[13px] font-semibold text-stone-800">
                                {formatBdt(order.totalAmount)}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${orderStatusClasses(order.status)}`}
                                >
                                  {orderStatusLabel(order.status)}
                                </span>
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${paymentStatusClasses(order.paymentStatus)}`}
                                >
                                  {paymentStatusLabel(order.paymentStatus)}
                                </span>
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                </div>

                {state === "ready" && orders.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <Package className="mx-auto size-7 text-stone-400" aria-hidden="true" />
                    <h2 className="mt-3 text-base font-bold text-stone-900">No orders for this batch</h2>
                    <p className="mt-1 text-sm text-stone-500">
                      Buyer orders for this harvest will appear here as they are placed.
                    </p>
                  </div>
                ) : null}

                {pagination && pagination.totalPages > 1 ? (
                  <div className="flex flex-col gap-3 border-t border-stone-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-stone-500">
                      Showing{" "}
                      <span className="font-semibold text-stone-700">
                        {(pagination.currentPage - 1) * pagination.pageSize + 1}
                      </span>{" "}
                      to{" "}
                      <span className="font-semibold text-stone-700">
                        {Math.min(pagination.currentPage * pagination.pageSize, pagination.totalCount)}
                      </span>{" "}
                      of <span className="font-semibold text-stone-700">{pagination.totalCount}</span>
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={pagination.currentPage <= 1}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ChevronLeft className="size-3.5" aria-hidden="true" />
                        Previous
                      </button>
                      <span className="text-xs text-stone-500">
                        Page <span className="font-semibold text-stone-800">{pagination.currentPage}</span> of{" "}
                        <span className="font-semibold text-stone-800">{pagination.totalPages}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setPage((p) => p + 1)}
                        disabled={pagination.currentPage >= pagination.totalPages}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Next
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
