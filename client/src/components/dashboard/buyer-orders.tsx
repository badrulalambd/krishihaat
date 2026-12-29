"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Leaf,
  Loader2,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  Store,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

type OrderStatus = "pending" | "confirmed" | "dispatched" | "delivered" | "failed" | "cancelled";
type PaymentStatus = "unpaid" | "paid" | "refund_pending";
type FilterStatus = "all" | "confirmed" | "dispatched" | "delivered" | "cancelled" | "failed";

type Order = {
  _id: string;
  batchTitle: string;
  cropName: string;
  image: string;
  farmName: string;
  quantityKg: number;
  totalAmount: number;
  harvestDate: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
};

type Pagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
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

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";
const PAGE_SIZE = 10;

const FILTERS: { key: FilterStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "dispatched", label: "Dispatched" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
  { key: "failed", label: "Failed" },
];

const ORDER_STATUSES: OrderStatus[] = ["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"];
const PAYMENT_STATUSES: PaymentStatus[] = ["unpaid", "paid", "refund_pending"];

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
  return `৳${new Intl.NumberFormat("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value)}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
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

function paymentLabel(status: PaymentStatus) {
  if (status === "paid") return "Paid";
  if (status === "refund_pending") return "Refund pending";
  return "Unpaid";
}

function paymentClasses(status: PaymentStatus) {
  if (status === "paid") return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
  if (status === "refund_pending") return "bg-amber-50 text-amber-700 ring-amber-600/15";
  return "bg-stone-100 text-stone-600 ring-stone-500/15";
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && ORDER_STATUSES.includes(value as OrderStatus);
}

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === "string" && PAYMENT_STATUSES.includes(value as PaymentStatus);
}

function isOrder(value: unknown): value is Order {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v._id === "string" &&
    typeof v.batchTitle === "string" &&
    typeof v.cropName === "string" &&
    typeof v.image === "string" &&
    typeof v.farmName === "string" &&
    typeof v.quantityKg === "number" && Number.isFinite(v.quantityKg) &&
    typeof v.totalAmount === "number" && Number.isFinite(v.totalAmount) &&
    typeof v.harvestDate === "string" && !Number.isNaN(new Date(v.harvestDate).getTime()) &&
    isOrderStatus(v.status) &&
    isPaymentStatus(v.paymentStatus) &&
    typeof v.createdAt === "string"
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

function isCounts(value: unknown): value is OrderCounts {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const keys: (keyof OrderCounts)[] = ["all", "pending", "confirmed", "dispatched", "delivered", "cancelled", "failed"];
  return keys.every((k) => typeof v[k] === "number" && Number.isFinite(v[k] as number));
}

function countForFilter(counts: OrderCounts | null, key: FilterStatus): number | null {
  if (!counts) return null;
  return counts[key];
}

export function BuyerOrders() {
  const [state, setState] = useState<LoadState>("loading");
  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [counts, setCounts] = useState<OrderCounts | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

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
        params.set("sort", "newest");
        if (statusFilter !== "all") params.set("status", statusFilter);
        if (debouncedSearch) params.set("search", debouncedSearch);

        const url = `${base}/api/orders?${params.toString()}`;

        let token = await resolveJwtToken();
        if (!token) {
          if (!cancelled) {
            setState("unauthorized");
            setErrorMessage("Your session has expired. Please sign in again to view your orders.");
          }
          return;
        }

        let response = await fetchJson(url, token);
        if (response.status === 401) {
          const refreshed = await refreshJwtToken();
          if (!refreshed) {
            if (!cancelled) {
              setState("unauthorized");
              setErrorMessage("Your session has expired. Please sign in again to view your orders.");
            }
            return;
          }
          token = refreshed;
          response = await fetchJson(url, token);
          if (response.status === 401) {
            if (!cancelled) {
              setState("unauthorized");
              setErrorMessage("Your session has expired. Please sign in again to view your orders.");
            }
            return;
          }
        }

        if (!response.ok) {
          throw new Error("Failed to load orders");
        }

        const body: unknown = await response.json();
        if (!body || typeof body !== "object" || (body as { success?: unknown }).success !== true) {
          throw new Error("Invalid orders response");
        }

        const data = (body as { data?: unknown }).data;
        if (!data || typeof data !== "object") {
          throw new Error("Invalid orders response");
        }

        const d = data as { orders?: unknown; pagination?: unknown; counts?: unknown };
        if (!Array.isArray(d.orders) || !d.orders.every(isOrder) || !isPagination(d.pagination) || !isCounts(d.counts)) {
          throw new Error("Invalid orders response");
        }

        if (cancelled) return;
        setOrders(d.orders);
        setPagination(d.pagination);
        setCounts(d.counts);
        setState("ready");
      } catch {
        if (cancelled) return;
        setState("error");
        setErrorMessage("We couldn't load your orders right now. Please try again.");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, debouncedSearch, page, retryKey]);

  const retry = () => setRetryKey((k) => k + 1);

  const handleFilterChange = (next: FilterStatus) => {
    setStatusFilter(next);
    setPage(1);
  };

  const clearSearch = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setPage(1);
  };

  const showInitialEmpty =
    state === "ready" &&
    orders.length === 0 &&
    statusFilter === "all" &&
    !debouncedSearch &&
    (counts?.all ?? 0) === 0;

  const showFilteredEmpty =
    state === "ready" &&
    orders.length === 0 &&
    !showInitialEmpty;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 flex-1">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-stone-400">Filter by status</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Order status filters">
              {FILTERS.map((filter) => {
                const active = statusFilter === filter.key;
                const count = countForFilter(counts, filter.key);
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => handleFilterChange(filter.key)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                      active
                        ? "bg-brand-green text-white shadow-sm shadow-brand-green/15"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
                    }`}
                  >
                    <span>{filter.label}</span>
                    <span
                      className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                        active ? "bg-white/20 text-white" : "bg-white text-stone-500"
                      }`}
                    >
                      {count ?? "—"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full xl:max-w-sm">
            <label htmlFor="order-search" className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-stone-400">
              Search orders
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
              <input
                id="order-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search batch, crop, or farm"
                className="h-11 w-full rounded-xl border border-stone-200 bg-white py-2 pl-10 pr-10 text-sm text-stone-800 outline-none transition-colors placeholder:text-stone-400 focus:border-brand-green/40 focus:ring-3 focus:ring-brand-green/10"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-stone-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold text-stone-900">Order history</h2>
            <p className="mt-1 text-sm text-stone-500">
              {pagination ? `${pagination.totalCount} ${pagination.totalCount === 1 ? "order" : "orders"} found` : "Your harvest pre-orders"}
              {statusFilter !== "all" ? ` in ${FILTERS.find((f) => f.key === statusFilter)?.label.toLowerCase()}` : ""}
              {debouncedSearch ? ` for “${debouncedSearch}”` : ""}.
            </p>
          </div>
          {state === "loading" && orders.length > 0 ? (
            <div className="inline-flex items-center gap-2 text-sm text-stone-500">
              <Loader2 className="size-4 animate-spin text-brand-green" aria-hidden="true" />
              Updating...
            </div>
          ) : null}
        </div>

        {state === "unauthorized" ? (
          <div className="px-5 py-12 sm:px-6">
            <div className="mx-auto flex max-w-md flex-col items-center text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <AlertCircle className="size-7" />
              </div>
              <h3 className="mt-5 text-lg font-bold text-stone-900">Sign in required</h3>
              <p className="mt-2 text-sm leading-6 text-stone-500">{errorMessage}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href={`/login?next=${encodeURIComponent("/dashboard/orders")}`} className="inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
                  Sign in
                </Link>
                <button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">
                  <RefreshCw className="size-4" /> Try again
                </button>
              </div>
            </div>
          </div>
        ) : state === "error" ? (
          <div className="px-5 py-12 sm:px-6">
            <div className="mx-auto flex max-w-md flex-col items-center text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <AlertCircle className="size-7" />
              </div>
              <h3 className="mt-5 text-lg font-bold text-stone-900">Unable to load orders</h3>
              <p className="mt-2 text-sm leading-6 text-stone-500">{errorMessage}</p>
              <button type="button" onClick={retry} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
                <RefreshCw className="size-4" /> Try again
              </button>
            </div>
          </div>
        ) : state === "loading" && orders.length === 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  <th className="px-6 py-4">Batch</th>
                  <th className="px-4 py-4">Farm</th>
                  <th className="px-4 py-4">Kg</th>
                  <th className="px-4 py-4">Total</th>
                  <th className="px-4 py-4">Harvest</th>
                  <th className="px-4 py-4">Progress</th>
                  <th className="px-6 py-4">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="size-12 animate-pulse rounded-xl bg-stone-100" />
                        <div className="space-y-2">
                          <div className="h-4 w-36 animate-pulse rounded bg-stone-100" />
                          <div className="h-3 w-20 animate-pulse rounded bg-stone-100" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4"><div className="h-4 w-28 animate-pulse rounded bg-stone-100" /></td>
                    <td className="px-4 py-4"><div className="h-4 w-14 animate-pulse rounded bg-stone-100" /></td>
                    <td className="px-4 py-4"><div className="h-4 w-20 animate-pulse rounded bg-stone-100" /></td>
                    <td className="px-4 py-4"><div className="h-4 w-24 animate-pulse rounded bg-stone-100" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-20 animate-pulse rounded-full bg-stone-100" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-16 animate-pulse rounded-full bg-stone-100" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : showInitialEmpty ? (
          <div className="px-5 py-14 text-center sm:px-6">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <ShoppingBag className="size-8" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-lg font-bold text-stone-900">No orders yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
              You haven&apos;t placed any harvest pre-orders yet. Explore the marketplace to find fresh batches from verified farmers.
            </p>
            <Link href="/batches" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-3 text-sm font-semibold text-white hover:bg-brand-green-dark">
              <Store className="size-4" aria-hidden="true" />
              Browse marketplace
            </Link>
          </div>
        ) : showFilteredEmpty ? (
          <div className="px-5 py-14 text-center sm:px-6">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
              <Package className="size-8" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-lg font-bold text-stone-900">No matching orders</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
              {debouncedSearch
                ? `No orders match “${debouncedSearch}”${statusFilter !== "all" ? ` in ${FILTERS.find((f) => f.key === statusFilter)?.label.toLowerCase()}` : ""}. Try a different search or filter.`
                : `You don't have any ${FILTERS.find((f) => f.key === statusFilter)?.label.toLowerCase()} orders right now.`}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {debouncedSearch ? (
                <button type="button" onClick={clearSearch} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">
                  <X className="size-4" /> Clear search
                </button>
              ) : null}
              {statusFilter !== "all" ? (
                <button type="button" onClick={() => handleFilterChange("all")} className="inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
                  View all orders
                </button>
              ) : null}
              <Link href="/batches" className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">
                <Store className="size-4" /> Marketplace
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="px-6 py-4">Batch</th>
                    <th className="px-4 py-4">Farm</th>
                    <th className="px-4 py-4">Kg</th>
                    <th className="px-4 py-4">Total</th>
                    <th className="px-4 py-4">Harvest</th>
                    <th className="px-4 py-4">Progress</th>
                    <th className="px-6 py-4">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {orders.map((order) => (
                    <tr key={order._id} className="transition-colors hover:bg-stone-50/60">
                      <td className="px-6 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={order.image}
                              alt={order.batchTitle}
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
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate font-semibold text-stone-800" title={order.batchTitle}>
                              {order.batchTitle}
                            </p>
                            <p className="mt-0.5 max-w-[220px] truncate text-xs text-stone-400" title={order.cropName}>
                              {order.cropName}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="max-w-[180px] truncate text-stone-600" title={order.farmName}>{order.farmName}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-medium text-stone-700">
                        {new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(order.quantityKg)} kg
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-stone-800">
                        {formatBdt(order.totalAmount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-stone-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="size-3.5 text-stone-400" aria-hidden="true" />
                          {formatDate(order.harvestDate)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses(order.status)}`}>
                          {statusLabel(order.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${paymentClasses(order.paymentStatus)}`}>
                          <span className={`size-1.5 rounded-full ${order.paymentStatus === "paid" ? "bg-emerald-500" : order.paymentStatus === "refund_pending" ? "bg-amber-500" : "bg-stone-400"}`} aria-hidden="true" />
                          {paymentLabel(order.paymentStatus)}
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

      <div className="flex justify-start">
        <Link href="/batches" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-green hover:text-brand-green-dark">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to marketplace
        </Link>
      </div>
    </div>
  );
}
