"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Boxes,
  CalendarDays,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Leaf,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Users,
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
import { NEXT_PUBLIC_API_URL, fetchWithAuth, getApiErrorMessage, isPlainObject } from "@/lib/api-auth";

type LoadState = "loading" | "ready" | "error" | "unauthorized" | "forbidden";

type MonthlyRevenuePoint = { month: string; revenue: number };
type OrderStatusPoint = { status: string; count: number };

type RecentTransaction = {
  id: string;
  transactionReference: string;
  buyerName: string;
  buyerEmail: string | null;
  amount: number;
  currency: string;
  status: string;
  date: string | null;
};

type RecentUser = {
  id: string;
  name: string;
  email: string | null;
  role: string;
  createdAt: string | null;
};

type Summary = {
  totalUsers: number;
  totalOperators: number;
  pendingOperatorVerifications: number;
  verifiedOperators: number;
  totalBatches: number;
  openBatches: number;
  totalOrders: number;
  totalSuccessfulPaymentRevenue: number;
  successfulPayments: number;
  monthlyRevenue: MonthlyRevenuePoint[];
  orderStatusDistribution: OrderStatusPoint[];
  recentTransactions: RecentTransaction[];
  recentUsers: RecentUser[];
};

const STATUS_COLORS: Record<string, string> = {
  pending: "#f4b942",
  confirmed: "#3b82f6",
  dispatched: "#6366f1",
  delivered: "#176b45",
  failed: "#dc2626",
  cancelled: "#78716c",
};

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isMonthlyPoint(value: unknown): value is MonthlyRevenuePoint {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as { month?: unknown }).month === "string" &&
    isNumber((value as { revenue?: unknown }).revenue)
  );
}

function isOrderStatusPoint(value: unknown): value is OrderStatusPoint {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as { status?: unknown }).status === "string" &&
    isNumber((value as { count?: unknown }).count)
  );
}

function isRecentTransaction(value: unknown): value is RecentTransaction {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.transactionReference === "string" &&
    typeof v.buyerName === "string" &&
    (v.buyerEmail === null || typeof v.buyerEmail === "string") &&
    isNumber(v.amount) &&
    typeof v.currency === "string" &&
    typeof v.status === "string" &&
    (v.date === null || typeof v.date === "string")
  );
}

function isRecentUser(value: unknown): value is RecentUser {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    (v.email === null || typeof v.email === "string") &&
    typeof v.role === "string" &&
    (v.createdAt === null || typeof v.createdAt === "string")
  );
}

function isSummary(value: unknown): value is Summary {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    isNumber(v.totalUsers) &&
    isNumber(v.totalOperators) &&
    isNumber(v.pendingOperatorVerifications) &&
    isNumber(v.verifiedOperators) &&
    isNumber(v.totalBatches) &&
    isNumber(v.openBatches) &&
    isNumber(v.totalOrders) &&
    isNumber(v.totalSuccessfulPaymentRevenue) &&
    isNumber(v.successfulPayments) &&
    Array.isArray(v.monthlyRevenue) &&
    v.monthlyRevenue.every(isMonthlyPoint) &&
    Array.isArray(v.orderStatusDistribution) &&
    v.orderStatusDistribution.every(isOrderStatusPoint) &&
    Array.isArray(v.recentTransactions) &&
    v.recentTransactions.every(isRecentTransaction) &&
    Array.isArray(v.recentUsers) &&
    v.recentUsers.every(isRecentUser)
  );
}

function formatBdt(value: number) {
  return `৳${new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(value)}`;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusLabel(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function paymentStatusClasses(status: string) {
  switch (status) {
    case "paid":
      return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
    case "checkout_created":
    case "creating":
      return "bg-amber-50 text-amber-700 ring-amber-600/15";
    case "failed":
      return "bg-red-50 text-red-700 ring-red-600/15";
    case "expired":
      return "bg-stone-100 text-stone-600 ring-stone-500/15";
    default:
      return "bg-stone-100 text-stone-600 ring-stone-500/15";
  }
}

function roleClasses(role: string) {
  switch (role) {
    case "admin":
      return "bg-brand-green/10 text-brand-green ring-brand-green/20";
    case "operator":
      return "bg-amber-50 text-amber-700 ring-amber-600/15";
    default:
      return "bg-stone-100 text-stone-600 ring-stone-500/15";
  }
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Users;
  tone: "green" | "gold" | "neutral" | "emerald" | "blue";
  href?: string;
}) {
  const toneClasses = {
    green: "bg-brand-green/10 text-brand-green",
    gold: "bg-brand-gold/15 text-amber-700",
    neutral: "bg-stone-100 text-stone-600",
    emerald: "bg-emerald-50 text-emerald-700",
    blue: "bg-blue-50 text-blue-700",
  }[tone];

  const content = (
    <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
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

  if (href) {
    return (
      <Link href={href} className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green/40">
        {content}
      </Link>
    );
  }

  return content;
}

export function AdminOverview() {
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
        const { response, unauthorized } = await fetchWithAuth(`${base}/api/admin/dashboard/summary`);

        if (cancelled) return;
        if (unauthorized || !response) {
          setState("unauthorized");
          return;
        }
        if (response.status === 403) {
          setState("forbidden");
          return;
        }
        if (!response.ok) {
          const body: unknown = await response.json().catch(() => null);
          throw new Error(getApiErrorMessage(body, "Failed to load admin dashboard summary"));
        }

        const body: unknown = await response.json();
        if (!isPlainObject(body) || body.success !== true || !isSummary(body.data)) {
          throw new Error("Invalid admin dashboard response");
        }

        if (cancelled) return;
        setSummary(body.data);
        setState("ready");
      } catch (error) {
        if (cancelled) return;
        setErrorMessage(error instanceof Error ? error.message : "We couldn't load the admin dashboard right now.");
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
          {Array.from({ length: 8 }).map((_, i) => (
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
      </div>
    );
  }

  if (state === "unauthorized") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertCircle className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-stone-900">Sign in required</h2>
        <p className="mt-2 text-sm text-stone-500">Your session has expired. Please sign in again.</p>
        <Link href="/login?next=%2Fadmin%2Fdashboard" className="mt-6 inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark">
          Sign in
        </Link>
      </div>
    );
  }

  if (state === "forbidden") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <ShieldCheck className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-stone-900">Admin access required</h2>
        <p className="mt-2 text-sm text-stone-500">This dashboard is available to administrators only.</p>
      </div>
    );
  }

  if (state === "error" || !summary) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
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

  const hasRevenue = summary.monthlyRevenue.some((point) => point.revenue > 0);
  const hasOrders = summary.totalOrders > 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Users" value={String(summary.totalUsers)} detail="All registered accounts" icon={Users} tone="neutral" href="/admin/dashboard/users" />
        <StatCard label="Total Operators" value={String(summary.totalOperators)} detail={`${summary.verifiedOperators} verified`} icon={BadgeCheck} tone="green" href="/admin/dashboard/users" />
        <StatCard label="Pending Verifications" value={String(summary.pendingOperatorVerifications)} detail="Operators awaiting review" icon={Clock3} tone="gold" href="/admin/dashboard/users" />
        <StatCard label="Verified Operators" value={String(summary.verifiedOperators)} detail="Approved to sell batches" icon={ShieldCheck} tone="emerald" href="/admin/dashboard/users" />
        <StatCard label="Total Batches" value={String(summary.totalBatches)} detail={`${summary.openBatches} currently open`} icon={Package} tone="neutral" href="/admin/dashboard/batches" />
        <StatCard label="Open Batches" value={String(summary.openBatches)} detail="Visible in marketplace" icon={Leaf} tone="green" href="/admin/dashboard/batches" />
        <StatCard label="Total Orders" value={String(summary.totalOrders)} detail="All order records" icon={ShoppingBag} tone="blue" href="/admin/dashboard/transactions" />
        <StatCard label="Successful Revenue" value={formatBdt(summary.totalSuccessfulPaymentRevenue)} detail={`${summary.successfulPayments} paid transaction${summary.successfulPayments === 1 ? "" : "s"}`} icon={CircleDollarSign} tone="gold" href="/admin/dashboard/transactions" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-stone-900">Monthly Revenue</h2>
              <p className="mt-1 text-sm text-stone-500">Successful paid payment revenue over the last 12 months.</p>
            </div>
            <span className="rounded-full bg-brand-green/5 px-3 py-1 text-xs font-semibold text-brand-green">Last 12 months</span>
          </div>

          <div className="mt-6 h-[300px]">
            {hasRevenue ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.monthlyRevenue} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminRevFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#176b45" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#176b45" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `৳${v}`} width={60} />
                  <Tooltip
                    formatter={(value) => [formatBdt(typeof value === "number" ? value : Number(value ?? 0)), "Revenue"]}
                    contentStyle={{ borderRadius: "12px", border: "1px solid #e7e5e4", boxShadow: "0 4px 12px rgba(0,0,0,0.06)" }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#176b45" strokeWidth={2.5} fill="url(#adminRevFill)" dot={{ r: 2, fill: "#176b45" }} activeDot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl bg-[#f7f8f4] text-center">
                <CircleDollarSign className="size-8 text-stone-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-stone-700">No paid revenue yet</p>
                <p className="mt-1 max-w-xs text-xs leading-5 text-stone-500">Successful payment revenue will appear here once buyers complete checkout.</p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-bold text-stone-900">Order Status Distribution</h2>
            <p className="mt-1 text-sm text-stone-500">Current order counts by lifecycle status.</p>
          </div>

          <div className="mt-6 h-[300px]">
            {hasOrders ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.orderStatusDistribution} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="status" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} tickFormatter={(v: string) => statusLabel(v)} />
                  <YAxis tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={false} allowDecimals={false} width={40} />
                  <Tooltip
                    formatter={(value) => [typeof value === "number" ? value : Number(value ?? 0), "Orders"]}
                    labelFormatter={(label) => statusLabel(String(label))}
                    contentStyle={{ borderRadius: "12px", border: "1px solid #e7e5e4", boxShadow: "0 4px 12px rgba(0,0,0,0.06)" }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={52}>
                    {summary.orderStatusDistribution.map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "#78716c"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl bg-[#f7f8f4] text-center">
                <Boxes className="size-8 text-stone-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-stone-700">No orders yet</p>
                <p className="mt-1 max-w-xs text-xs leading-5 text-stone-500">Order status distribution will appear when buyers place orders.</p>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-stone-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="text-base font-bold text-stone-900">Recent Transactions</h2>
              <p className="mt-1 text-sm text-stone-500">Latest payment attempts and their current status.</p>
            </div>
            <Link href="/admin/dashboard/transactions" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-green-dark">
              View transactions
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {summary.recentTransactions.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
                <CreditCard className="size-7" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-stone-900">No transactions yet</h3>
              <p className="mt-2 text-sm text-stone-500">Payment transactions will appear here after checkout activity.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="px-6 py-4">Reference</th>
                    <th className="px-4 py-4">Buyer</th>
                    <th className="px-4 py-4">Amount</th>
                    <th className="px-4 py-4">Date</th>
                    <th className="px-6 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {summary.recentTransactions.map((tx) => (
                    <tr key={tx.id} className="transition-colors hover:bg-stone-50/60">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-stone-800">{tx.transactionReference}</p>
                        <p className="mt-0.5 text-xs text-stone-400">{tx.id.slice(-10)}</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="max-w-[180px] truncate font-medium text-stone-700" title={tx.buyerName}>{tx.buyerName}</p>
                        <p className="mt-0.5 max-w-[180px] truncate text-xs text-stone-400" title={tx.buyerEmail ?? undefined}>{tx.buyerEmail ?? "—"}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-stone-800">{formatBdt(tx.amount)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-stone-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="size-3.5 text-stone-400" aria-hidden="true" />
                          {formatDate(tx.date)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${paymentStatusClasses(tx.status)}`}>
                          {statusLabel(tx.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-stone-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="text-base font-bold text-stone-900">Recently Registered Users</h2>
              <p className="mt-1 text-sm text-stone-500">Newest accounts across all roles.</p>
            </div>
            <Link href="/admin/dashboard/users" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-green-dark">
              Manage users
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {summary.recentUsers.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
                <Users className="size-7" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-stone-900">No users found</h3>
              <p className="mt-2 text-sm text-stone-500">Registered users will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="px-6 py-4">User</th>
                    <th className="px-4 py-4">Role</th>
                    <th className="px-6 py-4">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {summary.recentUsers.map((user) => (
                    <tr key={user.id} className="transition-colors hover:bg-stone-50/60">
                      <td className="px-6 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-green/10 text-xs font-bold text-brand-green">
                            {user.name.trim().slice(0, 1).toUpperCase() || "U"}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate font-semibold text-stone-800" title={user.name}>{user.name}</p>
                            <p className="mt-0.5 max-w-[220px] truncate text-xs text-stone-400" title={user.email ?? undefined}>{user.email ?? "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${roleClasses(user.role)}`}>
                          {user.role}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-stone-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="size-3.5 text-stone-400" aria-hidden="true" />
                          {formatDate(user.createdAt)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
