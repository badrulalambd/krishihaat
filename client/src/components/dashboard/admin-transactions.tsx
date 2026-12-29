"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ReceiptText,
  RefreshCw,
  Search,
} from "lucide-react";
import { NEXT_PUBLIC_API_URL, fetchWithAuth, getApiErrorMessage, isPlainObject } from "@/lib/api-auth";

type TransactionStatus = "valid" | "failed" | "cancelled" | "pending";
type FilterKey = "all" | "valid" | "failed" | "cancelled";
type LoadState = "loading" | "ready" | "error" | "unauthorized" | "forbidden";

type AdminTransaction = {
  id: string;
  transactionReference: string;
  buyerEmail: string | null;
  operatorEmail: string | null;
  cropName: string | null;
  amount: number;
  currency: string;
  method: string | null;
  status: TransactionStatus;
  date: string | null;
};

type TransactionCounts = {
  all: number;
  valid: number;
  failed: number;
  cancelled: number;
};

type TransactionSummary = {
  totalValidRevenue: number;
  totalTransactions: number;
  failedOrCancelled: number;
};

type Pagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
};

const API_BASE = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
const PAGE_SIZE = 10;
const EMPTY_COUNTS: TransactionCounts = { all: 0, valid: 0, failed: 0, cancelled: 0 };
const EMPTY_SUMMARY: TransactionSummary = {
  totalValidRevenue: 0,
  totalTransactions: 0,
  failedOrCancelled: 0,
};

const FILTER_BUTTONS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "valid", label: "Valid" },
  { key: "failed", label: "Failed" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS_BADGES: Record<TransactionStatus, { label: string; className: string }> = {
  valid: {
    label: "Valid",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  },
  failed: {
    label: "Failed",
    className: "bg-red-50 text-red-700 ring-red-600/15",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-stone-100 text-stone-600 ring-stone-500/15",
  },
  pending: {
    label: "Pending",
    className: "bg-amber-50 text-amber-700 ring-amber-600/15",
  },
};

function isTransactionStatus(value: unknown): value is TransactionStatus {
  return (
    value === "valid" ||
    value === "failed" ||
    value === "cancelled" ||
    value === "pending"
  );
}

function isAdminTransaction(value: unknown): value is AdminTransaction {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.transactionReference === "string" &&
    (v.buyerEmail === null || typeof v.buyerEmail === "string") &&
    (v.operatorEmail === null || typeof v.operatorEmail === "string") &&
    (v.cropName === null || typeof v.cropName === "string") &&
    typeof v.amount === "number" &&
    typeof v.currency === "string" &&
    (v.method === null || typeof v.method === "string") &&
    isTransactionStatus(v.status) &&
    (v.date === null || typeof v.date === "string")
  );
}

function isTransactionsData(value: unknown): value is {
  transactions: AdminTransaction[];
  pagination: Pagination;
  counts: TransactionCounts;
  summary: TransactionSummary;
} {
  if (!isPlainObject(value) || !Array.isArray(value.transactions)) return false;
  if (!isPlainObject(value.pagination) || !isPlainObject(value.counts) || !isPlainObject(value.summary)) {
    return false;
  }
  const p = value.pagination;
  const c = value.counts;
  const s = value.summary;
  return (
    value.transactions.every(isAdminTransaction) &&
    typeof p.totalCount === "number" &&
    typeof p.currentPage === "number" &&
    typeof p.pageSize === "number" &&
    typeof p.totalPages === "number" &&
    typeof c.all === "number" &&
    typeof c.valid === "number" &&
    typeof c.failed === "number" &&
    typeof c.cancelled === "number" &&
    typeof s.totalValidRevenue === "number" &&
    typeof s.totalTransactions === "number" &&
    typeof s.failedOrCancelled === "number"
  );
}

function formatBdt(value: number) {
  const safe = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return `৳${new Intl.NumberFormat("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

function formatCount(value: number) {
  return new Intl.NumberFormat("en-BD").format(
    typeof value === "number" && Number.isFinite(value) ? value : 0
  );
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

function getStatusBadge(status: TransactionStatus) {
  return STATUS_BADGES[status] ?? STATUS_BADGES.pending;
}

export function AdminTransactions() {
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [counts, setCounts] = useState<TransactionCounts>(EMPTY_COUNTS);
  const [summary, setSummary] = useState<TransactionSummary>(EMPTY_SUMMARY);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<LoadState>("loading");
  const hasLoadedRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!hasLoadedRef.current) setState("loading");
      setErrorMessage("");

      try {
        const params = new URLSearchParams({
          filter,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (search) params.set("search", search);

        const { response, unauthorized } = await fetchWithAuth(
          `${API_BASE}/api/admin/transactions?${params.toString()}`
        );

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
          throw new Error(getApiErrorMessage(body, "Failed to load transactions"));
        }

        const body: unknown = await response.json();
        if (!isPlainObject(body) || body.success !== true || !isTransactionsData(body.data)) {
          throw new Error("Invalid transactions response");
        }

        if (cancelled) return;
        setTransactions(body.data.transactions);
        setPagination(body.data.pagination);
        setCounts(body.data.counts);
        setSummary(body.data.summary);
        hasLoadedRef.current = true;
        setState("ready");
      } catch (error) {
        if (cancelled) return;
        setErrorMessage(error instanceof Error ? error.message : "Could not load transactions.");
        setState("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [filter, page, search, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  function selectFilter(nextFilter: FilterKey) {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
    setPage(1);
  }

  const showingStart =
    pagination && pagination.totalCount > 0 ? (page - 1) * pagination.pageSize + 1 : 0;
  const showingEnd = pagination ? Math.min(page * pagination.pageSize, pagination.totalCount) : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-green/5 px-3 py-1.5 text-xs font-semibold text-brand-green">
            <ReceiptText className="size-3.5" aria-hidden="true" />
            Payment records
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            Transactions
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
            A record of payment transactions across KrishiHaat, including successful payments,
            failed attempts, and cancelled checkouts.
          </p>
        </div>
      </header>

      <div
        role="group"
        aria-label="Filter transactions"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {FILTER_BUTTONS.map((button) => {
          const selected = filter === button.key;
          return (
            <button
              key={button.key}
              type="button"
              onClick={() => selectFilter(button.key)}
              aria-pressed={selected}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                selected
                  ? "border-brand-green bg-brand-green text-white shadow-sm"
                  : "border-stone-200 bg-white text-stone-600 hover:border-brand-green/30 hover:bg-brand-green/[0.04] hover:text-brand-green"
              }`}
            >
              <span className="whitespace-nowrap">{button.label}</span>
              <span
                className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                  selected ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"
                }`}
              >
                {formatCount(counts[button.key])}
              </span>
            </button>
          );
        })}
      </div>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Transaction summary">
        <div className="rounded-2xl bg-brand-green-dark p-5 text-white bg-[#176b45] shadow-sm sm:p-6">
          <p className="text-sm font-medium text-white/75">Total valid revenue</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-brand-gold sm:text-3xl">
            {state === "loading" ? (
              <span className="inline-block h-8 w-36 animate-pulse rounded-lg bg-white/15 align-middle" />
            ) : (
              formatBdt(summary.totalValidRevenue)
            )}
          </p>
          <p className="mt-2 text-xs text-white/65">
            {formatCount(counts.valid)} successfully paid transaction
            {counts.valid === 1 ? "" : "s"}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-sm font-medium text-stone-500">Transactions</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            {state === "loading" ? (
              <span className="inline-block h-8 w-20 animate-pulse rounded-lg bg-stone-100 align-middle" />
            ) : (
              formatCount(summary.totalTransactions)
            )}
          </p>
          <p className="mt-2 text-xs text-stone-400">Recorded payment attempts</p>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-sm font-medium text-stone-500">Failed or cancelled</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            {state === "loading" ? (
              <span className="inline-block h-8 w-20 animate-pulse rounded-lg bg-stone-100 align-middle" />
            ) : (
              formatCount(summary.failedOrCancelled)
            )}
          </p>
          <p className="mt-2 text-xs text-stone-400">Unsuccessful payment attempts</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-stone-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold text-stone-900">Transaction History</h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Search by transaction reference, buyer email, operator email, or crop.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search transactions..."
              aria-label="Search transactions by reference, buyer email, operator email, or crop"
              className="w-full rounded-full border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
            />
          </div>
        </div>

        {state === "loading" ? (
          <div className="space-y-4 p-6" aria-busy="true" aria-live="polite">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="h-4 w-28 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-40 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-32 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-20 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-20 animate-pulse rounded bg-stone-100" />
                <div className="h-5 w-20 animate-pulse rounded-full bg-stone-100" />
                <div className="h-4 w-24 animate-pulse rounded bg-stone-100" />
              </div>
            ))}
          </div>
        ) : state === "unauthorized" ? (
          <div className="px-6 py-14 text-center">
            <AlertCircle className="mx-auto size-8 text-amber-500" aria-hidden="true" />
            <h3 className="mt-3 text-base font-bold text-stone-900">Sign in required</h3>
            <p className="mt-1 text-sm text-stone-500">Your session has expired. Please sign in again.</p>
          </div>
        ) : state === "forbidden" ? (
          <div className="px-6 py-14 text-center">
            <AlertCircle className="mx-auto size-8 text-amber-500" aria-hidden="true" />
            <h3 className="mt-3 text-base font-bold text-stone-900">Admin access required</h3>
            <p className="mt-1 text-sm text-stone-500">Only administrators can view transactions.</p>
          </div>
        ) : state === "error" ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertCircle className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">Unable to load transactions</h3>
            <p className="mt-2 text-sm text-stone-500">{errorMessage}</p>
            <button
              type="button"
              onClick={reload}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <ReceiptText className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">
              {search ? "No matching transactions" : "No transactions in this view"}
            </h3>
            <p className="mt-2 text-sm text-stone-500">
              {search
                ? `No payment records match "${search}" in this filter. Try another search term.`
                : "There are no payment records for the selected filter yet."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/80 text-left text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    <th className="px-6 py-3.5">Transaction ID</th>
                    <th className="px-4 py-3.5">Buyer</th>
                    <th className="px-4 py-3.5">Operator</th>
                    <th className="px-4 py-3.5">Crop</th>
                    <th className="px-4 py-3.5">Amount</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {transactions.map((transaction) => {
                    const badge = getStatusBadge(transaction.status);
                    return (
                      <tr key={transaction.id} className="transition-colors hover:bg-stone-50/60">
                        <td className="whitespace-nowrap px-6 py-3 font-mono text-xs font-semibold text-stone-800">
                          {transaction.transactionReference || "—"}
                        </td>
                        <td className="max-w-[220px] truncate px-4 py-3 text-stone-600" title={transaction.buyerEmail ?? undefined}>
                          {transaction.buyerEmail?.trim() || "—"}
                        </td>
                        <td className="max-w-[220px] truncate px-4 py-3 text-stone-600" title={transaction.operatorEmail ?? undefined}>
                          {transaction.operatorEmail?.trim() || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                          {transaction.cropName?.trim() || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-stone-900 tabular-nums">
                          {formatBdt(transaction.amount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                          {transaction.method?.trim() || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-3 text-stone-600">
                          {formatDate(transaction.date)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && (
              <div className="flex flex-col gap-3 border-t border-stone-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-stone-500">
                  Showing {showingStart}–{showingEnd} of {formatCount(pagination.totalCount)} matching
                  transaction{pagination.totalCount === 1 ? "" : "s"} · Page {pagination.currentPage} of{" "}
                  {Math.max(1, pagination.totalPages)} · {pagination.pageSize} per page
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={pagination.currentPage <= 1}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="size-3.5" aria-hidden="true" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={pagination.currentPage >= pagination.totalPages}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
