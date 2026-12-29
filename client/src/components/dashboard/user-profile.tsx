"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CalendarDays,
  Loader2,
  LockKeyhole,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Role = "user" | "operator" | "admin";
type LoadState = "loading" | "ready" | "error" | "unauthorized";

type UserProfileData = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  role: Role;
  phone: string | null;
  district: string | null;
  address: string | null;
  farmName: string | null;
  isVerified: boolean;
  createdAt: string | null;
};

type EditableField = "name" | "phone" | "district" | "address" | "farmName";
type ProfileForm = Record<EditableField, string>;
type FormErrors = Partial<Record<EditableField, string>>;

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";
const ROLES: Role[] = ["user", "operator", "admin"];

const FIELD_LIMITS: Record<EditableField, number> = {
  name: 100,
  phone: 30,
  district: 100,
  address: 300,
  farmName: 120,
};

function emptyForm(): ProfileForm {
  return { name: "", phone: "", district: "", address: "", farmName: "" };
}

function toForm(profile: UserProfileData): ProfileForm {
  return {
    name: profile.name ?? "",
    phone: profile.phone ?? "",
    district: profile.district ?? "",
    address: profile.address ?? "",
    farmName: profile.farmName ?? "",
  };
}

function isRole(value: unknown): value is Role {
  return typeof value === "string" && ROLES.includes(value as Role);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function validateProfile(value: unknown, expectedRole: Role): value is UserProfileData {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.id === "string" &&
    isNullableString(value.name) &&
    isNullableString(value.email) &&
    isNullableString(value.image) &&
    isRole(value.role) &&
    value.role === expectedRole &&
    isNullableString(value.phone) &&
    isNullableString(value.district) &&
    isNullableString(value.address) &&
    isNullableString(value.farmName) &&
    typeof value.isVerified === "boolean" &&
    (value.createdAt === null || typeof value.createdAt === "string")
  );
}

function getInitials(name: string | null) {
  return (
    (name ?? "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U"
  );
}

function getRoleLabel(role: Role) {
  if (role === "operator") return "Operator";
  if (role === "admin") return "Administrator";
  return "Buyer";
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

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

async function fetchWithAuth(
  url: string,
  method: "GET" | "PATCH",
  body?: Record<string, unknown>
): Promise<{ response: Response | null; unauthorized: boolean }> {
  let token = await resolveJwtToken();
  if (!token) return { response: null, unauthorized: true };

  const request = (jwt: string) =>
    fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${jwt}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
    });

  let response = await request(token);
  if (response.status === 401) {
    const refreshed = await refreshJwtToken();
    if (!refreshed) return { response: null, unauthorized: true };
    token = refreshed;
    response = await request(token);
    if (response.status === 401) return { response: null, unauthorized: true };
  }

  return { response, unauthorized: false };
}

function parseResponseEnvelope(body: unknown): unknown {
  if (!isPlainObject(body) || body.success !== true) return null;
  const data = body.data;
  if (!isPlainObject(data)) return null;
  return "user" in data ? data.user : data;
}

function validateForm(
  form: ProfileForm,
  role: Role,
  editableFields: EditableField[]
): FormErrors {
  const errors: FormErrors = {};

  for (const field of editableFields) {
    const value = form[field].trim();

    if (field === "name" && !value) {
      errors.name = "Full name is required.";
      continue;
    }

    if (value.length > FIELD_LIMITS[field]) {
      errors[field] = `Must be ${FIELD_LIMITS[field]} characters or fewer.`;
    }
  }

  if (role === "operator" && !form.farmName.trim()) {
    // Farm name is optional; no error required.
    delete errors.farmName;
  }

  return errors;
}

function buildUpdatePayload(
  form: ProfileForm,
  saved: ProfileForm,
  editableFields: EditableField[]
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  for (const field of editableFields) {
    const next = form[field].trim() || null;
    const previous = saved[field].trim() || null;
    if (next !== previous) {
      payload[field] = next;
    }
  }

  return payload;
}

export function UserProfile({ role }: { role: Role }) {
  const [state, setState] = useState<LoadState>("loading");
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [form, setForm] = useState<ProfileForm>(emptyForm);
  const [savedForm, setSavedForm] = useState<ProfileForm>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const editableFields: EditableField[] =
    role === "operator"
      ? ["name", "phone", "district", "address", "farmName"]
      : ["name", "phone", "district", "address"];

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState("loading");

      try {
        const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
        const { response, unauthorized } = await fetchWithAuth(
          `${base}/api/users/me`,
          "GET"
        );

        if (unauthorized) {
          if (!cancelled) {
            setState("unauthorized");
          }
          return;
        }

        if (!response?.ok) {
          throw new Error("Failed to load profile");
        }

        const body: unknown = await response.json();
        const parsed = parseResponseEnvelope(body);

        if (!validateProfile(parsed, role)) {
          throw new Error("Invalid profile response");
        }

        if (cancelled) return;
        const nextForm = toForm(parsed);
        setProfile(parsed);
        setForm(nextForm);
        setSavedForm(nextForm);
        setErrors({});
        setState("ready");
      } catch {
        if (cancelled) return;
        setState("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [role, retryKey]);

  const hasChanges = editableFields.some(
    (field) => form[field].trim() !== savedForm[field].trim()
  );

  function updateField(field: EditableField, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function resetForm() {
    setForm(savedForm);
    setErrors({});
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !profile || !hasChanges) return;

    const validationErrors = validateForm(form, role, editableFields);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      toast.error("Please fix the highlighted fields before saving.");
      return;
    }

    const payload = buildUpdatePayload(form, savedForm, editableFields);
    if (Object.keys(payload).length === 0) return;

    setSubmitting(true);
    try {
      const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
      const { response, unauthorized } = await fetchWithAuth(
        `${base}/api/users/me`,
        "PATCH",
        payload
      );

      if (!response || unauthorized) {
        setState("unauthorized");
        toast.error("Your session has expired. Please sign in again.");
        return;
      }

      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const message =
          isPlainObject(body) && typeof body.message === "string" && body.message.trim()
            ? body.message
            : "Could not update your profile. Please try again.";
        toast.error(message);
        return;
      }

      const body: unknown = await response.json();
      const parsed = parseResponseEnvelope(body);
      if (!validateProfile(parsed, role)) {
        toast.error("Unexpected response from the server. Your changes were not saved.");
        return;
      }

      const nextForm = toForm(parsed);
      setProfile(parsed);
      setForm(nextForm);
      setSavedForm(nextForm);
      setErrors({});
      toast.success("Profile updated successfully.");
    } catch {
      toast.error("Network error. Your changes were not saved. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (state === "loading") {
    return (
      <div className="w-full space-y-6" aria-busy="true" aria-live="polite">
        <div className="rounded-2xl border border-brand-green/10 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-4">
            <div className="size-16 animate-pulse rounded-2xl bg-stone-100" />
            <div className="flex-1 space-y-3">
              <div className="h-5 w-40 animate-pulse rounded bg-stone-100" />
              <div className="h-4 w-56 animate-pulse rounded bg-stone-100" />
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3 text-stone-500">
            <Loader2 className="size-5 animate-spin text-brand-green" aria-hidden="true" />
            <p className="text-sm">Loading your profile...</p>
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
            <AlertCircle className="size-7" aria-hidden="true" />
          </div>
          <h2 className="mt-5 text-lg font-bold text-stone-900">Sign in required</h2>
          <p className="mt-2 text-sm leading-6 text-stone-500">
            Your session has expired. Please sign in again to manage your profile.
          </p>
          <Link
            href={`/login?next=${encodeURIComponent(
              role === "operator"
                ? "/operator/dashboard/profile"
                : role === "admin"
                  ? "/admin/dashboard/profile"
                  : "/dashboard/profile"
            )}`}
            className="mt-6 inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (state === "error" || !profile) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle className="size-7" aria-hidden="true" />
          </div>
          <h2 className="mt-5 text-lg font-bold text-stone-900">Unable to load profile</h2>
          <p className="mt-2 text-sm leading-6 text-stone-500">
            We couldn&apos;t load your profile details right now. Please try again.
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
          >
            <RefreshCw className="size-4" aria-hidden="true" /> Try again
          </button>
        </div>
      </div>
    );
  }

  const displayName = form.name.trim() || profile.name || "User";
  const isOperator = role === "operator";

  return (
    <div className="w-full space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8">
        <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-brand-green/[0.045] blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 right-36 size-40 rounded-full bg-brand-gold/10 blur-2xl" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-green/10 text-xl font-bold text-brand-green">
            <span>{getInitials(displayName)}</span>
            {profile.image ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profile.image}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              {displayName}
            </h1>
            <p className="mt-1 truncate text-sm text-stone-500">{profile.email ?? "—"}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-green/10 px-3 py-1 text-xs font-semibold text-brand-green">
                <UserRound className="size-3.5" aria-hidden="true" />
                {getRoleLabel(role)}
              </span>

              {isOperator ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    profile.isVerified
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {profile.isVerified ? (
                    <BadgeCheck className="size-3.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="size-3.5" aria-hidden="true" />
                  )}
                  {profile.isVerified ? "Verified" : "Pending Verification"}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-7">
            <div className="border-b border-stone-100 pb-4">
              <h2 className="text-base font-bold text-stone-900">Personal Information</h2>
              <p className="mt-1 text-sm text-stone-500">
                Keep your contact and delivery details up to date.
              </p>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-name">
                  Full Name <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="profile-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={FIELD_LIMITS.name}
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "profile-name-error" : undefined}
                  className="h-11 border-stone-200 bg-[#f7f8f4]/60"
                />
                {errors.name ? (
                  <p id="profile-name-error" className="text-xs font-medium text-red-600">
                    {errors.name}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-email">Email Address</Label>
                <div className="relative">
                  <Input
                    id="profile-email"
                    name="email"
                    type="email"
                    value={profile.email ?? ""}
                    readOnly
                    disabled
                    className="h-11 border-stone-200 bg-stone-50 pr-10 text-stone-500"
                  />
                  <LockKeyhole
                    className="pointer-events-none absolute right-3 top-3.5 size-4 text-stone-400"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-stone-400">Email address cannot be changed.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-phone">Phone Number</Label>
                <Input
                  id="profile-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={FIELD_LIMITS.phone}
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "profile-phone-error" : undefined}
                  className="h-11 border-stone-200 bg-[#f7f8f4]/60"
                />
                {errors.phone ? (
                  <p id="profile-phone-error" className="text-xs font-medium text-red-600">
                    {errors.phone}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-district">District</Label>
                <Input
                  id="profile-district"
                  name="district"
                  type="text"
                  autoComplete="address-level2"
                  maxLength={FIELD_LIMITS.district}
                  value={form.district}
                  onChange={(e) => updateField("district", e.target.value)}
                  aria-invalid={Boolean(errors.district)}
                  aria-describedby={errors.district ? "profile-district-error" : undefined}
                  className="h-11 border-stone-200 bg-[#f7f8f4]/60"
                />
                {errors.district ? (
                  <p id="profile-district-error" className="text-xs font-medium text-red-600">
                    {errors.district}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-address">Full Address</Label>
                <textarea
                  id="profile-address"
                  name="address"
                  rows={3}
                  autoComplete="street-address"
                  maxLength={FIELD_LIMITS.address}
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  aria-invalid={Boolean(errors.address)}
                  aria-describedby={errors.address ? "profile-address-error" : undefined}
                  className="w-full rounded-lg border border-stone-200 bg-[#f7f8f4]/60 px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-stone-400 focus-visible:border-brand-green focus-visible:ring-3 focus-visible:ring-brand-green/20 aria-invalid:border-red-500"
                />
                {errors.address ? (
                  <p id="profile-address-error" className="text-xs font-medium text-red-600">
                    {errors.address}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          {isOperator ? (
            <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
                <div className="flex size-10 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
                  <Building2 className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-stone-900">Farm Information</h2>
                  <p className="mt-0.5 text-sm text-stone-500">
                    Details shown to buyers on your harvest batches.
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="profile-farm-name">Farm Name</Label>
                  <Input
                    id="profile-farm-name"
                    name="farmName"
                    type="text"
                    maxLength={FIELD_LIMITS.farmName}
                    value={form.farmName}
                    onChange={(e) => updateField("farmName", e.target.value)}
                    aria-invalid={Boolean(errors.farmName)}
                    aria-describedby={errors.farmName ? "profile-farm-name-error" : undefined}
                    className="h-11 border-stone-200 bg-[#f7f8f4]/60"
                  />
                  {errors.farmName ? (
                    <p id="profile-farm-name-error" className="text-xs font-medium text-red-600">
                      {errors.farmName}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-[#f7f8f4]/60 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-stone-800">
                      Operator Verification
                    </p>
                    <p className="mt-0.5 text-xs text-stone-500">
                      Managed by KrishiHaat administrators.
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      profile.isVerified
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {profile.isVerified ? "Verified" : "Pending Verification"}
                  </span>
                </div>
              </div>
            </section>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={resetForm}
              disabled={submitting || !hasChanges}
              className="h-11 rounded-xl border-stone-200 px-5 font-semibold text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || !hasChanges}
              className="h-11 rounded-xl bg-brand-green px-6 font-semibold text-white hover:bg-brand-green-dark"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-stone-900">Account Information</h2>
                <p className="mt-0.5 text-sm text-stone-500">
                  Protected account details.
                </p>
              </div>
            </div>

            <dl className="mt-5 divide-y divide-stone-100 text-sm">
              <div className="flex items-start justify-between gap-4 py-3.5">
                <dt className="flex items-center gap-2 text-stone-500">
                  <Mail className="size-4 text-stone-400" aria-hidden="true" />
                  Email
                </dt>
                <dd className="min-w-0 break-all text-right font-semibold text-stone-800">
                  {profile.email ?? "—"}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-4 py-3.5">
                <dt className="flex items-center gap-2 text-stone-500">
                  <UserRound className="size-4 text-stone-400" aria-hidden="true" />
                  Account Role
                </dt>
                <dd className="text-right font-semibold text-stone-800">
                  {getRoleLabel(role)}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-4 py-3.5">
                <dt className="flex items-center gap-2 text-stone-500">
                  <CalendarDays className="size-4 text-stone-400" aria-hidden="true" />
                  Member Since
                </dt>
                <dd className="text-right font-semibold text-stone-800">
                  {formatDate(profile.createdAt)}
                </dd>
              </div>

              {isOperator ? (
                <div className="flex items-start justify-between gap-4 py-3.5">
                  <dt className="flex items-center gap-2 text-stone-500">
                    <BadgeCheck className="size-4 text-stone-400" aria-hidden="true" />
                    Verification
                  </dt>
                  <dd className="text-right font-semibold text-stone-800">
                    {profile.isVerified ? "Verified" : "Pending Verification"}
                  </dd>
                </div>
              ) : null}
            </dl>

            <p className="mt-4 rounded-xl bg-[#f7f8f4] px-4 py-3 text-xs leading-5 text-stone-500">
              Email, role, and verification status are managed by KrishiHaat and cannot be
              changed here.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
