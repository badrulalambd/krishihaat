"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Layers3,
  RefreshCw,
  Search,
} from "lucide-react";
import { NEXT_PUBLIC_API_URL, fetchWithAuth, getApiErrorMessage, isPlainObject } from "@/lib/api-auth";

type BatchStatus = "open" | "dispatched" | "delivered" | "cancelled";
type FilterKey = "all" | "open" | "dispatched" | "cancelled";
type LoadState = "loading" | "ready" | "error" | "unauthorized" | "forbidden";

type AdminBatch = {
  id: string;
  title: string;
  operatorName: string;
  operatorEmail: string;
  farmName: string;
  cropName: string;
  harvestDate: string | null;
  totalKg: number;
  availableKg: number;
  reservedKg: number;
  soldKg: number;
  status: BatchStatus;
};

type BatchCounts = {
  all: number;
  open: number;
  dispatched: number;
  cancelled: number;
};

type Pagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
};

const API_BASE = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
const PAGE_SIZE = 10;
const EMPTY_COUNTS: BatchCounts = { all: 0, open: 0, dispatched: 0, cancelled: 0 };

const FILTER_BUTTONS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "dispatched", label: "Dispatched" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS_BADGES: Record<BatchStatus, { label: string; className: string }> = {
  open: {
    label: "Open",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  },
  dispatched: {
    label: "Dispatched",
    className: "bg-sky-50 text-sky-700 ring-sky-600/15",
  },
  delivered: {
    label: "Delivered",
    className: "bg-brand-green/10 text-brand-green ring-brand-green/20",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-stone-100 text-stone-600 ring-stone-500/15",
  },
};

function isBatchStatus(value: unknown): value is BatchStatus {
  return value === "open" || value === "dispatched" || value === "delivered" || value === "cancelled";
}

function isAdminBatch(value: unknown): value is AdminBatch {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    typeof v.operatorName === "string" &&
    typeof v.operatorEmail === "string" &&
    typeof v.farmName === "string" &&
    typeof v.cropName === "string" &&
    (v.harvestDate === null || typeof v.harvestDate === "string") &&
    typeof v.totalKg === "number" &&
    typeof v.availableKg === "number" &&
    typeof v.reservedKg === "number" &&
    typeof v.soldKg === "number" &&
    isBatchStatus(v.status)
  );
}

function isBatchesData(value: unknown): value is {
  batches: AdminBatch[];
  pagination: Pagination;
  counts: BatchCounts;
} {
  if (!isPlainObject(value) || !Array.isArray(value.batches) || !isPlainObject(value.pagination)) {
    return false;
  }
  if (!isPlainObject(value.counts)) return false;
  const p = value.pagination;
  const c = value.counts;
  return (
    value.batches.every(isAdminBatch) &&
    typeof p.totalCount === "number" &&
    typeof p.currentPage === "number" &&
    typeof p.pageSize === "number" &&
    typeof p.totalPages === "number" &&
    typeof c.all === "number" &&
    typeof c.open === "number" &&
    typeof c.dispatched === "number" &&
    typeof c.cancelled === "number"
  );
}

function asKg(value: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value * 100) / 100
    : 0;
}

function formatKg(value: number) {
  const kg = asKg(value);
  return Number.isInteger(kg) ? String(kg) : String(Number(kg.toFixed(2)));
}

function getSoldKg(batch: AdminBatch) {
  if (
    typeof batch.soldKg === "number" &&
    Number.isFinite(batch.soldKg) &&
    batch.soldKg >= 0
  ) {
    return Math.round(batch.soldKg * 100) / 100;
  }
  return Math.max(0, Math.round((asKg(batch.totalKg) - asKg(batch.availableKg)) * 100) / 100);
}

function formatHarvestDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function getStatusBadge(status: BatchStatus) {
  return STATUS_BADGES[status] ?? STATUS_BADGES.open;
}

export function AdminBatches() {
  const [batches, setBatches] = useState<AdminBatch[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [counts, setCounts] = useState<BatchCounts>(EMPTY_COUNTS);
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
          status: filter,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (search) params.set("search", search);

        const { response, unauthorized } = await fetchWithAuth(
          `${API_BASE}/api/admin/batches?${params.toString()}`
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
          throw new Error(getApiErrorMessage(body, "Failed to load batches"));
        }

        const body: unknown = await response.json();
        if (!isPlainObject(body) || body.success !== true || !isBatchesData(body.data)) {
          throw new Error("Invalid batches response");
        }

        if (cancelled) return;
        setBatches(body.data.batches);
        setPagination(body.data.pagination);
        setCounts(body.data.counts);
        hasLoadedRef.current = true;
        setState("ready");
      } catch (error) {
        if (cancelled) return;
        setErrorMessage(error instanceof Error ? error.message : "Could not load batches.");
        setState("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [filter, page, search, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  function selectFilter(nextFilter: FilterKey) {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
    setPage(1);
  }

  const showingStart = pagination && pagination.totalCount > 0 ? (page - 1) * pagination.pageSize + 1 : 0;
  const showingEnd = pagination ? Math.min(page * pagination.pageSize, pagination.totalCount) : 0;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8">
        <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-brand-green/[0.045] blur-2xl" />
        <div className="relative">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-green/5 px-3 py-1.5 text-xs font-semibold text-brand-green">
            <Layers3 className="size-3.5" aria-hidden="true" />
            Harvest monitoring
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            All Batches
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
            Monitor every harvest batch across all operators, including open, dispatched, delivered,
            and cancelled listings.
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-stone-100 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">Batch Directory</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Search by batch title, crop, operator, or farm name.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search batches..."
                aria-label="Search batches by title, crop, operator, or farm name"
                className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
              />
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter batches by status"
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
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                    selected
                      ? "border-brand-green bg-brand-green text-white shadow-sm"
                      : "border-stone-200 bg-white text-stone-700 hover:border-brand-green/30 hover:bg-brand-green/[0.04]"
                  }`}
                >
                  <span className="whitespace-nowrap">{button.label}</span>
                  <span
                    className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold ${
                      selected ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {counts[button.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {state === "loading" ? (
          <div className="space-y-4 p-6" aria-busy="true" aria-live="polite">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="h-4 w-40 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-32 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-20 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-24 animate-pulse rounded bg-stone-100" />
                <div className="h-4 w-20 animate-pulse rounded bg-stone-100" />
                <div className="h-5 w-20 animate-pulse rounded-full bg-stone-100" />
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
            <p className="mt-1 text-sm text-stone-500">Only administrators can view all batches.</p>
          </div>
        ) : state === "error" ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertCircle className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">Unable to load batches</h3>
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
        ) : batches.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <Layers3 className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">
              {search ? "No matching batches" : "No batches in this view"}
            </h3>
            <p className="mt-2 text-sm text-stone-500">
              {search
                ? `No batches match "${search}" in this filter. Try another search term.`
                : "There are no batches for the selected status yet."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="px-6 py-4">Batch</th>
                    <th className="px-4 py-4">Operator</th>
                    <th className="px-4 py-4">Crop</th>
                    <th className="px-4 py-4">Harvest</th>
                    <th className="px-4 py-4">Sold/Total</th>
                    <th className="px-6 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {batches.map((batch) => {
                    const badge = getStatusBadge(batch.status);
                    const farmName = batch.farmName.trim();
                    const operatorName = batch.operatorName.trim();
                    return (
                      <tr key={batch.id} className="transition-colors hover:bg-stone-50/60">
                        <td className="max-w-[260px] px-6 py-3.5">
                          <span className="block truncate font-semibold text-stone-900" title={batch.title}>
                            {batch.title.trim() || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-stone-900">
                              {farmName || "—"}
                            </p>
                            <p className="truncate text-xs text-stone-500">
                              {operatorName || "—"}
                            </p>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-stone-600">
                          {batch.cropName.trim() || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-stone-600">
                          {formatHarvestDate(batch.harvestDate)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium text-stone-700 tabular-nums">
                          {formatKg(getSoldKg(batch))}/{formatKg(batch.totalKg)} kg
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${badge.className}`}
                          >
                            {badge.label}
                          </span>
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
                  Showing {showingStart}–{showingEnd} of {pagination.totalCount} matching batch
                  {pagination.totalCount === 1 ? "" : "es"} · Page {pagination.currentPage} of{" "}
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
