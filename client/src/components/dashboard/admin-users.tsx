"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { NEXT_PUBLIC_API_URL, fetchWithAuth, getApiErrorMessage, isPlainObject } from "@/lib/api-auth";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
  district: string | null;
  farmName: string | null;
  isVerified: boolean;
  createdAt: string | null;
};

type UserCounts = {
  all: number;
  users: number;
  operators: number;
  waitingVerification: number;
  admins: number;
};

type Pagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
};

type FilterKey = "all" | "users" | "operators" | "waiting" | "admins";
type LoadState = "loading" | "ready" | "error" | "unauthorized" | "forbidden";
type Feedback = { tone: "success" | "error"; message: string };
type VerificationTarget = { user: AdminUser; nextVerified: boolean };

const API_BASE = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
const PAGE_SIZE = 10;
const EMPTY_COUNTS: UserCounts = {
  all: 0,
  users: 0,
  operators: 0,
  waitingVerification: 0,
  admins: 0,
};

const FILTER_BUTTONS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "users", label: "Users" },
  { key: "operators", label: "Operators" },
  { key: "waiting", label: "Waiting Verification" },
  { key: "admins", label: "Admins" },
];

function isAdminUser(value: unknown): value is AdminUser {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    typeof v.email === "string" &&
    typeof v.role === "string" &&
    typeof v.isVerified === "boolean" &&
    (v.image === null || typeof v.image === "string") &&
    (v.district === null || typeof v.district === "string") &&
    (v.farmName === null || typeof v.farmName === "string") &&
    (v.createdAt === null || typeof v.createdAt === "string")
  );
}

function isUsersData(value: unknown): value is {
  users: AdminUser[];
  pagination: Pagination;
  counts: UserCounts;
} {
  if (!isPlainObject(value) || !Array.isArray(value.users) || !isPlainObject(value.pagination)) {
    return false;
  }
  if (!isPlainObject(value.counts)) return false;
  const p = value.pagination;
  const c = value.counts;
  return (
    value.users.every(isAdminUser) &&
    typeof p.totalCount === "number" &&
    typeof p.currentPage === "number" &&
    typeof p.pageSize === "number" &&
    typeof p.totalPages === "number" &&
    typeof c.all === "number" &&
    typeof c.users === "number" &&
    typeof c.operators === "number" &&
    typeof c.waitingVerification === "number" &&
    typeof c.admins === "number"
  );
}

function isValidHttpUrl(value: string | null) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function getInitials(name: string) {
  const cleaned = name.trim().replace(/[^\p{L}\s]/gu, "");
  return cleaned.slice(0, 2).toUpperCase() || "?";
}

function formatJoinedDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

const ROLE_BADGES: Record<string, { label: string; className: string }> = {
  user: {
    label: "Buyer",
    className: "bg-stone-100 text-stone-700 ring-stone-500/15",
  },
  operator: {
    label: "Operator",
    className: "bg-brand-green/10 text-brand-green ring-brand-green/20",
  },
  admin: {
    label: "Admin",
    className: "bg-brand-gold/25 text-[#7c5700] ring-brand-gold/50",
  },
};

function getRoleBadge(role: string) {
  return (
    ROLE_BADGES[role] ?? {
      label: role.charAt(0).toUpperCase() + role.slice(1),
      className: "bg-stone-100 text-stone-700 ring-stone-500/15",
    }
  );
}

export function AdminUsers() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [counts, setCounts] = useState<UserCounts>(EMPTY_COUNTS);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<LoadState>("loading");
  const hasLoadedRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [verificationTarget, setVerificationTarget] = useState<VerificationTarget | null>(null);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);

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
          `${API_BASE}/api/admin/users?${params.toString()}`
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
          throw new Error(getApiErrorMessage(body, "Failed to load users"));
        }

        const body: unknown = await response.json();
        if (!isPlainObject(body) || body.success !== true || !isUsersData(body.data)) {
          throw new Error("Invalid users response");
        }

        if (cancelled) return;
        setUsers(body.data.users);
        setPagination(body.data.pagination);
        setCounts(body.data.counts);
        hasLoadedRef.current = true;
        setState("ready");
      } catch (error) {
        if (cancelled) return;
        setErrorMessage(error instanceof Error ? error.message : "Could not load users.");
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
    setFeedback(null);
    setFilter(nextFilter);
    setPage(1);
  }

  async function handleConfirmVerification() {
    if (!verificationTarget || pendingUserId) return;
    const target = verificationTarget;
    setPendingUserId(target.user.id);
    setFeedback(null);

    try {
      const { response, unauthorized } = await fetchWithAuth(
        `${API_BASE}/api/admin/operators/${target.user.id}/verification`,
        {
          method: "PATCH",
          body: { isVerified: target.nextVerified },
        }
      );

      if (unauthorized || !response) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !isPlainObject(body) || body.success !== true || !isPlainObject(body.data)) {
        throw new Error(getApiErrorMessage(body, "Could not update operator verification"));
      }

      const confirmedVerified =
        typeof body.data.isVerified === "boolean" ? body.data.isVerified : target.nextVerified;

      setUsers((prev) =>
        prev.map((item) =>
          item.id === target.user.id ? { ...item, isVerified: confirmedVerified } : item
        )
      );
      setVerificationTarget(null);
      setFeedback({
        tone: "success",
        message: `${target.user.name} is now ${confirmedVerified ? "verified" : "unverified"}.`,
      });
      reload();
    } catch (error) {
      setVerificationTarget(null);
      setFeedback({
        tone: "error",
        message: error instanceof Error ? error.message : "Could not update operator verification.",
      });
    } finally {
      setPendingUserId(null);
    }
  }

  const showingStart = pagination && pagination.totalCount > 0 ? (page - 1) * pagination.pageSize + 1 : 0;
  const showingEnd = pagination ? Math.min(page * pagination.pageSize, pagination.totalCount) : 0;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8">
        <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-brand-green/[0.045] blur-2xl" />
        <div className="relative">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-green/5 px-3 py-1.5 text-xs font-semibold text-brand-green">
            <Users className="size-3.5" aria-hidden="true" />
            Account management
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Manage Users
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
            Review buyers, operators, and administrators, and manage operator verification requests.
          </p>
        </div>
      </section>

      {feedback && (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          <span className="flex-1 leading-6">{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded-md p-1 text-current opacity-70 hover:opacity-100"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-stone-100 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">All Accounts</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Search by name or email and filter by account type.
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
                placeholder="Search name or email..."
                aria-label="Search users by name or email"
                className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
              />
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter users"
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          >
            {FILTER_BUTTONS.map((button) => {
              const selected = filter === button.key;
              const count = counts[button.key === "waiting" ? "waitingVerification" : button.key];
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
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {state === "loading" ? (
          <div className="space-y-3 p-6" aria-busy="true" aria-live="polite">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="size-11 shrink-0 animate-pulse rounded-full bg-stone-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-stone-100" />
                  <div className="h-3 w-56 animate-pulse rounded bg-stone-100" />
                </div>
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
            <p className="mt-1 text-sm text-stone-500">Only administrators can manage users.</p>
          </div>
        ) : state === "error" ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertCircle className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">Unable to load users</h3>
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
        ) : users.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <Users className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">
              {search ? "No matching users" : "No users in this view"}
            </h3>
            <p className="mt-2 text-sm text-stone-500">
              {search
                ? `No accounts match "${search}" in this filter. Try another search term.`
                : "There are no accounts for the selected filter yet."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="px-6 py-4">User</th>
                    <th className="px-4 py-4">Role</th>
                    <th className="px-4 py-4">District</th>
                    <th className="px-4 py-4">Joined</th>
                    <th className="px-6 py-4">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {users.map((user) => {
                    const roleBadge = getRoleBadge(user.role);
                    const isOperator = user.role === "operator";
                    return (
                      <tr key={user.id} className="transition-colors hover:bg-stone-50/60">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            {isValidHttpUrl(user.image) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={user.image ?? ""}
                                alt={user.name}
                                className="size-11 shrink-0 rounded-full border border-stone-200 object-cover"
                              />
                            ) : (
                              <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-green/10 text-sm font-bold text-brand-green ring-1 ring-inset ring-brand-green/20">
                                {getInitials(user.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-stone-900">{user.name}</p>
                              <p className="truncate text-xs text-stone-500">{user.email || "—"}</p>
                              {isOperator && user.farmName && (
                                <p className="truncate text-xs text-stone-400">{user.farmName}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${roleBadge.className}`}
                          >
                            {roleBadge.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-stone-600">
                          {user.district?.trim() || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-stone-600">
                          {formatJoinedDate(user.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5">
                          {!isOperator ? (
                            <span className="text-sm text-stone-400">Not Needed</span>
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                                  user.isVerified
                                    ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                                    : "bg-amber-50 text-amber-700 ring-amber-600/15"
                                }`}
                              >
                                {user.isVerified ? (
                                  <BadgeCheck className="size-3.5" aria-hidden="true" />
                                ) : (
                                  <Clock3 className="size-3.5" aria-hidden="true" />
                                )}
                                {user.isVerified ? "Verified" : "Pending"}
                              </span>
                              <button
                                type="button"
                                disabled={pendingUserId !== null}
                                onClick={() =>
                                  setVerificationTarget({
                                    user,
                                    nextVerified: !user.isVerified,
                                  })
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                  user.isVerified
                                    ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                    : "border-brand-green/20 bg-brand-green/5 text-brand-green hover:bg-brand-green/10"
                                }`}
                              >
                                {user.isVerified ? (
                                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                                ) : (
                                  <UserRound className="size-3.5" aria-hidden="true" />
                                )}
                                {user.isVerified ? "Unverify" : "Verify"}
                              </button>
                            </div>
                          )}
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
                  Showing {showingStart}–{showingEnd} of {pagination.totalCount} matching user
                  {pagination.totalCount === 1 ? "" : "s"} · Page {pagination.currentPage} of{" "}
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

      <ConfirmDialog
        open={verificationTarget !== null}
        onOpenChange={(open) => {
          if (!open && !pendingUserId) setVerificationTarget(null);
        }}
        title={verificationTarget?.nextVerified ? "Verify operator?" : "Unverify operator?"}
        description={
          verificationTarget
            ? verificationTarget.nextVerified
              ? `Verify "${verificationTarget.user.name}"? Their operator profile will be marked as verified.`
              : `Remove verification from "${verificationTarget.user.name}"? Their profile will return to pending verification.`
            : "Confirm verification status change?"
        }
        confirmLabel={verificationTarget?.nextVerified ? "Verify" : "Unverify"}
        cancelLabel="Cancel"
        tone={verificationTarget?.nextVerified ? "green" : "gold"}
        processing={pendingUserId !== null}
        onConfirm={() => void handleConfirmVerification()}
      />
    </div>
  );
}
