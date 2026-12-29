"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Leaf,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  NEXT_PUBLIC_API_URL,
  fetchWithAuth,
  getApiErrorMessage,
  isPlainObject,
} from "@/lib/api-auth";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";

type BatchStatus = "open" | "dispatched" | "delivered" | "cancelled";
type FilterStatus = "all" | BatchStatus;
type ActionType = "dispatch" | "deliver" | "cancel" | "delete";
type LoadState = "loading" | "ready" | "error" | "unauthorized" | "verification_required";

type OperatorBatch = {
  _id: string;
  title: string;
  cropName: string;
  category: string;
  image: string;
  harvestDate: string;
  totalKg: number;
  availableKg: number;
  reservedKg: number;
  pricePerKg: number;
  status: BatchStatus;
  soldKg: number;
  orderCount: number;
  hasOrders: boolean;
  eligibleDispatchOrders: number;
  eligibleDeliverOrders: number;
};

type BatchCounts = {
  all: number;
  open: number;
  dispatched: number;
  delivered: number;
  cancelled: number;
};

type Pagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
};

type PendingAction = {
  type: ActionType;
  batch: OperatorBatch;
};

const PAGE_SIZE = 10;
const FILTERS: { key: FilterStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "dispatched", label: "Dispatched" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];
const VALID_FILTERS = new Set<string>(FILTERS.map((f) => f.key));
const VALID_STATUSES = new Set<string>(["open", "dispatched", "delivered", "cancelled"]);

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

function isBatchStatus(value: unknown): value is BatchStatus {
  return typeof value === "string" && VALID_STATUSES.has(value);
}

function asCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function isBatch(value: unknown): value is OperatorBatch {
  if (!isPlainObject(value)) return false;
  return (
    typeof value._id === "string" &&
    typeof value.title === "string" &&
    typeof value.cropName === "string" &&
    typeof value.category === "string" &&
    (typeof value.image === "string" || value.image === null || value.image === undefined) &&
    typeof value.harvestDate === "string" &&
    typeof value.totalKg === "number" &&
    typeof value.pricePerKg === "number" &&
    isBatchStatus(value.status)
  );
}

function isCounts(value: unknown): value is BatchCounts {
  if (!isPlainObject(value)) return false;
  return (["all", "open", "dispatched", "delivered", "cancelled"] as const).every(
    (key) => typeof value[key] === "number" && Number.isFinite(value[key])
  );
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

function normaliseBatch(value: OperatorBatch): OperatorBatch {
  return {
    _id: value._id,
    title: value.title,
    cropName: value.cropName,
    category: value.category,
    image: typeof value.image === "string" ? value.image : "",
    harvestDate: value.harvestDate,
    totalKg: asCount(value.totalKg),
    availableKg: asCount(value.availableKg),
    reservedKg: asCount(value.reservedKg),
    pricePerKg: asCount(value.pricePerKg),
    status: value.status,
    soldKg: asCount(value.soldKg),
    orderCount: asCount(value.orderCount),
    hasOrders: value.hasOrders === true || asCount(value.orderCount) > 0,
    eligibleDispatchOrders: asCount(value.eligibleDispatchOrders),
    eligibleDeliverOrders: asCount(value.eligibleDeliverOrders),
  };
}

function statusBadgeClasses(status: BatchStatus) {
  switch (status) {
    case "open":
      return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
    case "dispatched":
      return "bg-sky-50 text-sky-700 ring-sky-600/15";
    case "delivered":
      return "bg-brand-green/10 text-brand-green ring-brand-green/20";
    case "cancelled":
      return "bg-stone-100 text-stone-600 ring-stone-500/15";
  }
}

function statusLabel(status: BatchStatus) {
  switch (status) {
    case "open":
      return "Open";
    case "dispatched":
      return "Dispatched";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled";
  }
}

const ACTION_DIALOGS: Record<
  ActionType,
  {
    title: string;
    description: string;
    confirmLabel: string;
    tone: "green" | "gold" | "danger";
    successMessage: string;
  }
> = {
  dispatch: {
    title: "Mark batch as dispatched?",
    description:
      "All eligible paid and confirmed orders in this batch will be dispatched, and the batch status will change to Dispatched. Unpaid and failed orders are not dispatched.",
    confirmLabel: "Mark as Dispatched",
    tone: "green",
    successMessage: "Batch marked as dispatched.",
  },
  deliver: {
    title: "Mark batch as delivered?",
    description:
      "All eligible dispatched orders in this batch will be marked as delivered, and the batch status will change to Delivered. This action cannot be undone.",
    confirmLabel: "Mark as Delivered",
    tone: "green",
    successMessage: "Batch marked as delivered.",
  },
  cancel: {
    title: "Cancel this batch?",
    description:
      "This batch will be closed to new buyers and its status will change to Cancelled. Existing orders are not affected.",
    confirmLabel: "Cancel Batch",
    tone: "gold",
    successMessage: "Batch cancelled.",
  },
  delete: {
    title: "Delete this batch permanently?",
    description:
      "This batch has no associated orders and will be permanently deleted. This action cannot be undone.",
    confirmLabel: "Delete Batch",
    tone: "danger",
    successMessage: "Batch deleted.",
  },
};

function BatchImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const valid = /^https?:\/\//i.test(src) && !failed;

  return (
    <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-stone-200/80 bg-brand-green/5">
      {valid ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex size-full items-center justify-center text-brand-green/60" aria-hidden="true">
          <Leaf className="size-4" />
        </div>
      )}
    </div>
  );
}

export function OperatorBatches() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedStatus = searchParams.get("status");
  const statusFilter: FilterStatus =
    requestedStatus && VALID_FILTERS.has(requestedStatus)
      ? (requestedStatus as FilterStatus)
      : "all";

  const [page, setPage] = useState(1);
  const [batches, setBatches] = useState<OperatorBatch[]>([]);
  const [counts, setCounts] = useState<BatchCounts | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [actionPending, setActionPending] = useState<PendingAction | null>(null);
  const [processingAction, setProcessingAction] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const actionLockRef = useRef(false);

  const handleFilterChange = (next: FilterStatus) => {
    setPage(1);
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") {
      params.delete("status");
    } else {
      params.set("status", next);
    }
    const query = params.toString();
    router.replace(query ? `/operator/dashboard/batches?${query}` : "/operator/dashboard/batches", {
      scroll: false,
    });
  };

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
        if (statusFilter !== "all") params.set("status", statusFilter);

        const { response, unauthorized } = await fetchWithAuth(
          `${base}/api/batches/operator?${params.toString()}`,
          { method: "GET" }
        );

        if (unauthorized || !response) {
          if (!cancelled) setState("unauthorized");
          return;
        }

        if (response.status === 403) {
          if (!cancelled) setState("verification_required");
          return;
        }

        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || !isPlainObject(body) || body.success !== true || !isPlainObject(body.data)) {
          throw new Error("Invalid batches response");
        }

        const data = body.data;
        if (
          !Array.isArray(data.batches) ||
          !data.batches.every(isBatch) ||
          !isCounts(data.counts) ||
          !isPagination(data.pagination)
        ) {
          throw new Error("Invalid batches response");
        }

        if (cancelled) return;
        if (data.pagination.totalPages > 0 && page > data.pagination.totalPages) {
          setPage(data.pagination.totalPages);
          return;
        }
        setBatches(data.batches.map(normaliseBatch));
        setCounts(data.counts);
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
  }, [statusFilter, page, retryKey]);

  const runAction = useCallback(
    async (pending: PendingAction) => {
      if (actionLockRef.current) return;
      actionLockRef.current = true;
      setProcessingAction(true);

      try {
        const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
        const batchId = encodeURIComponent(pending.batch._id);

        let url: string;
        let method: "PATCH" | "DELETE";
        if (pending.type === "dispatch") {
          url = `${base}/api/orders/operator/batch/${batchId}/dispatch`;
          method = "PATCH";
        } else if (pending.type === "deliver") {
          url = `${base}/api/orders/operator/batch/${batchId}/deliver`;
          method = "PATCH";
        } else if (pending.type === "cancel") {
          url = `${base}/api/batches/${batchId}/cancel`;
          method = "PATCH";
        } else {
          url = `${base}/api/batches/${batchId}`;
          method = "DELETE";
        }

        const { response, unauthorized } = await fetchWithAuth(url, { method });

        if (unauthorized || !response) {
          toast.error("Your session has expired. Please sign in again.");
          return;
        }

        const body: unknown = await response.json().catch(() => null);

        if (response.status === 403) {
          setState("verification_required");
          toast.error("Your operator account must be verified to manage batches.");
          return;
        }

        if (!response.ok) {
          const message = getApiErrorMessage(body, "This batch action could not be completed.");
          toast.error(message);
          if (response.status === 409) {
            setActionPending(null);
            setRetryKey((key) => key + 1);
          }
          return;
        }

        toast.success(ACTION_DIALOGS[pending.type].successMessage);
        setActionPending(null);
        setRetryKey((key) => key + 1);
      } catch {
        toast.error("Network error. Please try again.");
      } finally {
        actionLockRef.current = false;
        setProcessingAction(false);
      }
    },
    []
  );

  const retry = () => setRetryKey((key) => key + 1);

  if (state === "verification_required") {
    return (
      <section className="rounded-xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm">
        <h1 className="text-xl font-bold text-stone-900">Verification required</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
          Your operator account is awaiting admin approval. Once verified, you can manage your
          harvest batches.
        </p>
        <Link
          href="/operator/dashboard"
          className="mt-6 inline-flex items-center rounded-lg bg-brand-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
        >
          Back to Overview
        </Link>
      </section>
    );
  }

  const dialog = actionPending ? ACTION_DIALOGS[actionPending.type] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">My Batches</h1>
          <p className="mt-1 text-sm text-stone-500">
            Edit open batches, move them forward, or manage your harvest.
          </p>
        </div>
        <Link
          href="/operator/dashboard/batches/new"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-green px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-green-dark"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add a Batch
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Batch status filters">
        {FILTERS.map((filter) => {
          const active = statusFilter === filter.key;
          const count = counts ? counts[filter.key] : null;
          return (
            <button
              key={filter.key}
              type="button"
              onClick={() => handleFilterChange(filter.key)}
              aria-pressed={active}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-brand-green bg-brand-green text-white shadow-xs"
                  : "border-stone-200 bg-white text-stone-600 hover:border-brand-green/30 hover:text-brand-green"
              }`}
            >
              <span>{filter.label}</span>
              <span
                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? "bg-white/20 text-white" : "bg-stone-100 text-stone-500"
                }`}
              >
                {count ?? "—"}
              </span>
            </button>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-sm">
        {state === "unauthorized" ? (
          <div className="px-5 py-12 text-center">
            <AlertCircle className="mx-auto size-7 text-amber-600" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-stone-900">Sign in required</h2>
            <p className="mt-1 text-sm text-stone-500">
              Your session has expired. Please sign in again to view your batches.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link
                href={`/login?next=${encodeURIComponent("/operator/dashboard/batches")}`}
                className="inline-flex items-center rounded-lg bg-brand-green px-4 py-2 text-sm font-semibold text-white hover:bg-brand-green-dark"
              >
                Sign in
              </Link>
              <button
                type="button"
                onClick={retry}
                className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                <RefreshCw className="size-4" /> Try again
              </button>
            </div>
          </div>
        ) : state === "error" ? (
          <div className="px-5 py-12 text-center">
            <AlertCircle className="mx-auto size-7 text-red-500" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-stone-900">Unable to load batches</h2>
            <p className="mt-1 text-sm text-stone-500">
              We couldn&apos;t load your batches right now. Please try again.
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
              <table className="w-full min-w-[1040px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    <th className="px-5 py-3 font-semibold">Batch</th>
                    <th className="px-4 py-3 font-semibold">Harvest</th>
                    <th className="px-4 py-3 font-semibold">Sold / Total</th>
                    <th className="px-4 py-3 font-semibold">Available / Reserved</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {state === "loading" && batches.length === 0
                    ? Array.from({ length: 5 }).map((_, index) => (
                        <tr key={index} aria-hidden="true">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="size-10 animate-pulse rounded-lg bg-stone-100" />
                              <div className="space-y-2">
                                <div className="h-3.5 w-36 animate-pulse rounded bg-stone-100" />
                                <div className="h-2.5 w-20 animate-pulse rounded bg-stone-100" />
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5"><div className="h-3.5 w-20 animate-pulse rounded bg-stone-100" /></td>
                          <td className="px-4 py-3.5"><div className="h-3.5 w-20 animate-pulse rounded bg-stone-100" /></td>
                          <td className="px-4 py-3.5"><div className="h-3.5 w-24 animate-pulse rounded bg-stone-100" /></td>
                          <td className="px-4 py-3.5"><div className="h-3.5 w-16 animate-pulse rounded bg-stone-100" /></td>
                          <td className="px-4 py-3.5"><div className="h-5 w-16 animate-pulse rounded-full bg-stone-100" /></td>
                          <td className="px-5 py-3.5"><div className="ml-auto h-7 w-40 animate-pulse rounded-md bg-stone-100" /></td>
                        </tr>
                      ))
                    : batches.map((batch) => {
                        const canManageOpen =
                          batch.status === "open" && !batch.hasOrders;
                        const canDispatch =
                          batch.status === "open" && batch.eligibleDispatchOrders > 0;
                        const canDeliver =
                          batch.status === "dispatched" && batch.eligibleDeliverOrders > 0;

                        return (
                          <tr key={batch._id} className="transition-colors hover:bg-stone-50/60">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <BatchImage src={batch.image} alt={batch.title} />
                                <div className="min-w-0">
                                  <p
                                    className="max-w-[220px] truncate text-[13px] font-semibold text-stone-800"
                                    title={batch.title}
                                  >
                                    {batch.title}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-stone-400">
                                    {batch.category || batch.cropName}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-stone-600">
                              {formatDate(batch.harvestDate)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-[13px] font-medium text-stone-700">
                              {formatKg(batch.soldKg)} / {formatKg(batch.totalKg)} kg
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-[13px]">
                              <span className="font-medium text-stone-700">
                                {formatKg(batch.availableKg)} kg available
                              </span>
                              <span className="block text-[11px] text-stone-400">
                                {formatKg(batch.reservedKg)} kg reserved
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-[13px] font-medium text-stone-700">
                              {formatBdt(batch.pricePerKg)}/kg
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusBadgeClasses(batch.status)}`}
                              >
                                {statusLabel(batch.status)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <Link
                                  href={`/operator/dashboard/batches/${encodeURIComponent(batch._id)}/orders`}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 text-[11px] font-semibold text-stone-700 transition-colors hover:bg-stone-50"
                                >
                                  <Eye className="size-3" aria-hidden="true" />
                                  View Orders
                                </Link>

                                {canManageOpen ? (
                                  <Link
                                    href={`/operator/dashboard/batches/${encodeURIComponent(batch._id)}/edit`}
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 text-[11px] font-semibold text-stone-700 transition-colors hover:bg-stone-50"
                                  >
                                    <Pencil className="size-3" aria-hidden="true" />
                                    Edit
                                  </Link>
                                ) : null}

                                {canDispatch ? (
                                  <button
                                    type="button"
                                    disabled={processingAction}
                                    onClick={() => setActionPending({ type: "dispatch", batch })}
                                    className="inline-flex h-7 items-center gap-1 rounded-md bg-brand-green px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-brand-green-dark disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <Truck className="size-3" aria-hidden="true" />
                                    Mark as Dispatched
                                  </button>
                                ) : null}

                                {canDeliver ? (
                                  <button
                                    type="button"
                                    disabled={processingAction}
                                    onClick={() => setActionPending({ type: "deliver", batch })}
                                    className="inline-flex h-7 items-center gap-1 rounded-md bg-brand-green px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-brand-green-dark disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <Truck className="size-3" aria-hidden="true" />
                                    Mark as Delivered
                                  </button>
                                ) : null}

                                {canManageOpen ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={processingAction}
                                      onClick={() => setActionPending({ type: "cancel", batch })}
                                      className="inline-flex h-7 items-center gap-1 rounded-md bg-brand-gold px-2.5 text-[11px] font-semibold text-[#26372d] transition-colors hover:bg-[#e8a92f] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      <XCircle className="size-3" aria-hidden="true" />
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={processingAction}
                                      onClick={() => setActionPending({ type: "delete", batch })}
                                      className="inline-flex h-7 items-center gap-1 rounded-md border border-red-100 bg-white px-2.5 text-[11px] font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      <Trash2 className="size-3" aria-hidden="true" />
                                      Delete
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>

            {state === "ready" && batches.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <h2 className="text-base font-bold text-stone-900">
                  {statusFilter === "all" ? "No batches yet" : `No ${statusFilter} batches`}
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  {statusFilter === "all"
                    ? "Publish your first harvest batch to start receiving pre-orders from buyers."
                    : "There are no batches in this status right now."}
                </p>
                <Link
                  href="/operator/dashboard/batches/new"
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-green px-4 py-2 text-sm font-semibold text-white hover:bg-brand-green-dark"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Add a Batch
                </Link>
              </div>
            ) : null}

            {state === "loading" && batches.length > 0 ? (
              <div className="flex items-center justify-end gap-2 border-t border-stone-100 px-5 py-2.5 text-xs text-stone-500">
                <Loader2 className="size-3.5 animate-spin text-brand-green" aria-hidden="true" />
                Updating...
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

      <ConfirmDialog
        open={actionPending !== null}
        onOpenChange={(open) => {
          if (!open) setActionPending(null);
        }}
        title={dialog?.title ?? ""}
        description={dialog?.description ?? ""}
        confirmLabel={dialog?.confirmLabel ?? "Confirm"}
        tone={dialog?.tone ?? "green"}
        processing={processingAction}
        onConfirm={() => {
          if (actionPending) void runAction(actionPending);
        }}
      />
    </div>
  );
}
