"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  Boxes,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Leaf,
  Loader2,
  Package,
  RefreshCw,
  ShoppingBasket,
  Sprout,
  TrendingUp,
  Warehouse,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { authClient } from "@/lib/auth-client";

type LoadState = "loading" | "ready" | "error" | "unauthorized" | "forbidden";

type MonthlyRevenuePoint = { month: string; revenue: number };
type RevenueByCropPoint = { cropName: string; revenue: number };

type RecentBatch = {
  batchId: string;
  title: string;
  cropName: string;
  image: string;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  pricePerKg: number;
  harvestDate: string | null;
  status: "open" | "dispatched" | "delivered" | "cancelled";
  createdAt: string | null;
};

type Summary = {
  totalBatches: number;
  openBatches: number;
  totalKgSold: number;
  totalRevenue: number;
  totalHarvestQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  monthlyRevenue: MonthlyRevenuePoint[];
  revenueByCrop: RevenueByCropPoint[];
  recentBatches: RecentBatch[];
};

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";
const CROP_COLORS = ["#176b45", "#2f8a5b", "#f4b942", "#8fbf6a", "#5aa37a", "#d99a2b"];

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
  return `৳${new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(value)}`;
}

function formatKg(value: number) {
  return `${new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(value)} kg`;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isMonthlyPoint(value: unknown): value is MonthlyRevenuePoint {
  return !!value && typeof value === "object" && typeof (value as { month?: unknown }).month === "string" && isNumber((value as { revenue?: unknown }).revenue);
}

function isCropPoint(value: unknown): value is RevenueByCropPoint {
  return !!value && typeof value === "object" && typeof (value as { cropName?: unknown }).cropName === "string" && isNumber((value as { revenue?: unknown }).revenue);
}

function isRecentBatch(value: unknown): value is RecentBatch {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.batchId === "string" &&
    typeof v.title === "string" &&
    typeof v.cropName === "string" &&
    typeof v.image === "string" &&
    isNumber(v.totalQuantity) &&
    isNumber(v.availableQuantity) &&
    isNumber(v.reservedQuantity) &&
    isNumber(v.pricePerKg) &&
    (v.harvestDate === null || typeof v.harvestDate === "string") &&
    typeof v.status === "string" &&
    ["open", "dispatched", "delivered", "cancelled"].includes(v.status) &&
    (v.createdAt === null || typeof v.createdAt === "string")
  );
}

function isSummary(value: unknown): value is Summary {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    isNumber(v.totalBatches) &&
    isNumber(v.openBatches) &&
    isNumber(v.totalKgSold) &&
    isNumber(v.totalRevenue) &&
    isNumber(v.totalHarvestQuantity) &&
    isNumber(v.availableQuantity) &&
    isNumber(v.reservedQuantity) &&
    Array.isArray(v.monthlyRevenue) && v.monthlyRevenue.every(isMonthlyPoint) &&
    Array.isArray(v.revenueByCrop) && v.revenueByCrop.every(isCropPoint) &&
    Array.isArray(v.recentBatches) && v.recentBatches.every(isRecentBatch)
  );
}

function batchStatusClasses(status: RecentBatch["status"]) {
  if (status === "open") return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
  if (status === "dispatched") return "bg-blue-50 text-blue-700 ring-blue-600/15";
  if (status === "delivered") return "bg-brand-green/10 text-brand-green ring-brand-green/20";
  return "bg-stone-100 text-stone-600 ring-stone-500/15";
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Package;
  tone: "green" | "gold" | "neutral" | "emerald";
}) {
  const toneClasses = {
    green: "bg-brand-green/10 text-brand-green",
    gold: "bg-brand-gold/15 text-amber-700",
    neutral: "bg-stone-100 text-stone-600",
    emerald: "bg-emerald-50 text-emerald-700",
  }[tone];

  return (
    <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-stone-500">{label}</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900">{value}</p>
          <p className="mt-2 text-xs leading-5 text-stone-500">{detail}</p>
        </div>
        <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${toneClasses}`} aria-hidden="true">
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}

export function OperatorOverview() {
  const [state, setState] = useState<LoadState>("loading");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState("loading");
      setErrorMessage("");

      try {
        const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
        const url = `${base}/api/orders/operator/summary`;

        let token = await resolveJwtToken();
        if (!token) {
          if (!cancelled) setState("unauthorized");
          return;
        }

        let response = await fetchJson(url, token);
        if (response.status === 401) {
          const refreshed = await refreshJwtToken();
          if (!refreshed) {
            if (!cancelled) setState("unauthorized");
            return;
          }
          token = refreshed;
          response = await fetchJson(url, token);
          if (response.status === 401) {
            if (!cancelled) setState("unauthorized");
            return;
          }
        }

        if (response.status === 403) {
          if (!cancelled) setState("forbidden");
          return;
        }

        if (!response.ok) {
          throw new Error("Failed to load summary");
        }

        const body: unknown = await response.json();
        if (!body || typeof body !== "object" || (body as { success?: unknown }).success !== true) {
          throw new Error("Invalid summary response");
        }

        const data = (body as { data?: unknown }).data;
        if (!isSummary(data)) {
          throw new Error("Invalid summary response");
        }

        if (cancelled) return;
        setSummary(data);
        setState("ready");
      } catch {
        if (cancelled) return;
        setErrorMessage("We couldn't load your operator dashboard right now. Please try again.");
        setState("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const retry = () => setRetryKey((k) => k + 1);

  if (state === "loading") {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm">
              <div className="h-4 w-24 animate-pulse rounded bg-stone-100" />
              <div className="mt-4 h-8 w-20 animate-pulse rounded bg-stone-100" />
              <div className="mt-3 h-3 w-32 animate-pulse rounded bg-stone-100" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="h-[340px] animate-pulse rounded-2xl border border-stone-200/80 bg-white" />
          <div className="h-[340px] animate-pulse rounded-2xl border border-stone-200/80 bg-white" />
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-stone-200/80 bg-white" />
      </div>
    );
  }

  if (state === "unauthorized") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertCircle className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-stone-900">Sign in required</h2>
        <p className="mt-2 text-sm text-stone-500">Your session has expired. Please sign in again.</p>
        <Link href="/login?next=%2Foperator%2Fdashboard" className="mt-6 inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
          Sign in
        </Link>
      </div>
    );
  }

  if (state === "forbidden") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <BadgeCheck className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-stone-900">Operator verification required</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
          This dashboard is available to verified operators only. If your account is pending verification, please wait for admin approval.
        </p>
        <button type="button" onClick={retry} className="mt-6 inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">
          <RefreshCw className="size-4" aria-hidden="true" /> Try again
        </button>
      </div>
    );
  }

  if (state === "error" || !summary) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <AlertCircle className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-stone-900">Unable to load dashboard</h2>
        <p className="mt-2 text-sm text-stone-500">{errorMessage}</p>
        <button type="button" onClick={retry} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
          <RefreshCw className="size-4" aria-hidden="true" /> Try again
        </button>
      </div>
    );
  }

  const hasSales = summary.totalRevenue > 0 || summary.totalKgSold > 0;
  const hasBatches = summary.totalBatches > 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Revenue" value={formatBdt(summary.totalRevenue)} detail="From successfully paid orders" icon={CircleDollarSign} tone="green" />
        <StatCard label="Kg Sold" value={formatKg(summary.totalKgSold)} detail="Delivered by verified paid sales" icon={TrendingUp} tone="emerald" />
        <StatCard label="Total Batches" value={String(summary.totalBatches)} detail={`${summary.openBatches} currently open`} icon={Package} tone="gold" />
        <StatCard label="Open Batches" value={String(summary.openBatches)} detail="Available for buyer pre-orders" icon={Leaf} tone="neutral" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Harvest Quantity" value={formatKg(summary.totalHarvestQuantity)} detail="Across all your batches" icon={Boxes} tone="neutral" />
        <StatCard label="Available Quantity" value={formatKg(summary.availableQuantity)} detail="Ready for new orders" icon={Warehouse} tone="emerald" />
        <StatCard label="Reserved Quantity" value={formatKg(summary.reservedQuantity)} detail="Held for placed orders" icon={ShoppingBasket} tone="gold" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-stone-900">Monthly Revenue</h2>
              <p className="mt-1 text-sm text-stone-500">Paid order revenue over the last 12 months.</p>
            </div>
            <span className="rounded-full bg-brand-green/5 px-3 py-1 text-xs font-semibold text-brand-green">Last 12 months</span>
          </div>

          <div className="mt-6 h-[280px]">
            {hasSales || summary.monthlyRevenue.some((p) => p.revenue > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.monthlyRevenue} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="opRevFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#176b45" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#176b45" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `৳${v}`} width={56} />
                  <Tooltip
                    formatter={(value) => [formatBdt(typeof value === "number" ? value : Number(value ?? 0)), "Revenue"]}
                    contentStyle={{ borderRadius: "12px", border: "1px solid #e7e5e4", boxShadow: "0 4px 12px rgba(0,0,0,0.06)" }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#176b45" strokeWidth={2.5} fill="url(#opRevFill)" dot={{ r: 2, fill: "#176b45" }} activeDot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl bg-[#f7f8f4] text-center">
                <TrendingUp className="size-8 text-stone-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-stone-700">No sales revenue yet</p>
                <p className="mt-1 max-w-xs text-xs leading-5 text-stone-500">Paid order revenue will appear here once buyers complete checkout.</p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-bold text-stone-900">Revenue by Crop</h2>
            <p className="mt-1 text-sm text-stone-500">Which crops are generating paid sales.</p>
          </div>

          <div className="mt-6 h-[280px]">
            {summary.revenueByCrop.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.revenueByCrop} margin={{ top: 8, right: 8, left: -10, bottom: 0 }} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `৳${v}`} />
                  <YAxis type="category" dataKey="cropName" tick={{ fontSize: 12, fill: "#57534e" }} tickLine={false} axisLine={false} width={90} />
                  <Tooltip
                    formatter={(value) => [formatBdt(typeof value === "number" ? value : Number(value ?? 0)), "Revenue"]}
                    contentStyle={{ borderRadius: "12px", border: "1px solid #e7e5e4", boxShadow: "0 4px 12px rgba(0,0,0,0.06)" }}
                  />
                  <Bar dataKey="revenue" radius={[0, 8, 8, 0]} maxBarSize={36}>
                    {summary.revenueByCrop.map((entry, index) => (
                      <Cell key={entry.cropName} fill={CROP_COLORS[index % CROP_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl bg-[#f7f8f4] text-center">
                <Sprout className="size-8 text-stone-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-stone-700">No crop sales yet</p>
                <p className="mt-1 max-w-xs text-xs leading-5 text-stone-500">Crop-wise revenue will appear after your first paid order.</p>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-stone-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold text-stone-900">Recent Batches</h2>
            <p className="mt-1 text-sm text-stone-500">Your latest harvest batches and current availability.</p>
          </div>
          <Link href="/operator/dashboard/batches" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-green-dark">
            View all batches
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {!hasBatches ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <Package className="size-8" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-lg font-bold text-stone-900">No batches yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
              Create your first harvest batch to start receiving pre-orders from buyers.
            </p>
            <Link href="/operator/dashboard/batches/new" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-3 text-sm font-semibold text-white hover:bg-brand-green-dark">
              Add a batch
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  <th className="px-6 py-4">Batch</th>
                  <th className="px-4 py-4">Harvest</th>
                  <th className="px-4 py-4">Total</th>
                  <th className="px-4 py-4">Available</th>
                  <th className="px-4 py-4">Reserved</th>
                  <th className="px-4 py-4">Price/kg</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-6 py-4">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {summary.recentBatches.map((batch) => (
                  <tr key={batch.batchId} className="transition-colors hover:bg-stone-50/60">
                    <td className="px-6 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative size-11 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                          {batch.image ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={batch.image}
                                alt={batch.title}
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
                          <p className="max-w-[240px] truncate font-semibold text-stone-800" title={batch.title}>{batch.title}</p>
                          <p className="mt-0.5 text-xs text-stone-400">{batch.cropName || "Crop"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-stone-600">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="size-3.5 text-stone-400" aria-hidden="true" />
                        {formatDate(batch.harvestDate)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-stone-700">{formatKg(batch.totalQuantity)}</td>
                    <td className="whitespace-nowrap px-4 py-4 font-medium text-emerald-700">{formatKg(batch.availableQuantity)}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-amber-700">{formatKg(batch.reservedQuantity)}</td>
                    <td className="whitespace-nowrap px-4 py-4 font-semibold text-stone-800">{formatBdt(batch.pricePerKg)}</td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${batchStatusClasses(batch.status)}`}>
                        {batch.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-stone-500">{formatDate(batch.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
