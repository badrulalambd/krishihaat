"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CircleDollarSign,
  ImageIcon,
  Info,
  Loader2,
  Package,
  RefreshCw,
  Sprout,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Crop = {
  _id: string;
  name: string;
  category: string;
  image?: string | null;
  isActive: boolean;
};

type BatchForm = {
  cropId: string;
  title: string;
  description: string;
  harvestDate: string;
  district: string;
  totalKg: string;
  minOrderKg: string;
  pricePerKg: string;
  deliveryCharge: string;
  image: string;
};

type FormErrors = Partial<Record<keyof BatchForm, string>>;
type CropsState = "loading" | "ready" | "error";

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";
const TITLE_MAX_LENGTH = 150;
const DESCRIPTION_MAX_LENGTH = 1000;

const EMPTY_FORM: BatchForm = {
  cropId: "",
  title: "",
  description: "",
  harvestDate: "",
  district: "",
  totalKg: "",
  minOrderKg: "",
  pricePerKg: "",
  deliveryCharge: "0",
  image: "",
};

function getBusinessToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function formatBdt(value: number) {
  return `৳${new Intl.NumberFormat("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`;
}

function formatKg(value: number) {
  return `${new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(value)} kg`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCrop(value: unknown): value is Crop {
  if (!isPlainObject(value)) return false;
  return (
    typeof value._id === "string" &&
    typeof value.name === "string" &&
    typeof value.category === "string" &&
    typeof value.isActive === "boolean" &&
    (value.image === null || value.image === undefined || typeof value.image === "string")
  );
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
  method: "GET" | "POST" | "PATCH",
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

function validateForm(form: BatchForm, crops: Crop[], today: string): FormErrors {
  const errors: FormErrors = {};
  const selectedCrop = crops.find((crop) => crop._id === form.cropId);

  if (!form.cropId || !selectedCrop || !selectedCrop.isActive) {
    errors.cropId = "Select an active crop.";
  }

  const title = form.title.trim();
  if (!title) {
    errors.title = "Batch title is required.";
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `Title cannot exceed ${TITLE_MAX_LENGTH} characters.`;
  }

  const description = form.description.trim();
  if (!description) {
    errors.description = "Description is required.";
  } else if (description.length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description cannot exceed ${DESCRIPTION_MAX_LENGTH} characters.`;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.harvestDate) || form.harvestDate < today) {
    errors.harvestDate = "Select today or a future harvest date.";
  }

  if (!form.district.trim()) {
    errors.district = "District is required.";
  }

  const totalKg = Number(form.totalKg);
  if (!form.totalKg.trim() || !Number.isFinite(totalKg) || totalKg <= 0) {
    errors.totalKg = "Total harvest quantity must be greater than 0.";
  }

  const minOrderKg = Number(form.minOrderKg);
  if (!form.minOrderKg.trim() || !Number.isFinite(minOrderKg) || minOrderKg <= 0) {
    errors.minOrderKg = "Minimum order quantity must be greater than 0.";
  } else if (Number.isFinite(totalKg) && minOrderKg > totalKg) {
    errors.minOrderKg = "Minimum order quantity cannot exceed total quantity.";
  }

  const pricePerKg = Number(form.pricePerKg);
  if (!form.pricePerKg.trim() || !Number.isFinite(pricePerKg) || pricePerKg <= 0) {
    errors.pricePerKg = "Price per kg must be greater than 0.";
  }

  const deliveryCharge = Number(form.deliveryCharge);
  if (!form.deliveryCharge.trim() || !Number.isFinite(deliveryCharge) || deliveryCharge < 0) {
    errors.deliveryCharge = "Delivery charge cannot be negative.";
  }

  const image = form.image.trim();
  if (!image) {
    errors.image = "Image URL is required.";
  } else if (!isValidHttpUrl(image)) {
    errors.image = "Enter a valid HTTP/HTTPS image URL.";
  }

  return errors;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs font-medium text-red-600">
      {message}
    </p>
  );
}

type EditableBatchRecord = {
  _id: string;
  cropId: string;
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: string;
  totalKg: number;
  minOrderKg: number;
  pricePerKg: number;
  deliveryCharge: number;
  status: string;
  hasOrders: boolean;
};

function toDateInputValue(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isEditableBatch(value: unknown): value is EditableBatchRecord {
  if (!isPlainObject(value)) return false;
  return (
    typeof value._id === "string" &&
    typeof value.cropId === "string" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    (typeof value.image === "string" || value.image === null || value.image === undefined) &&
    typeof value.district === "string" &&
    typeof value.harvestDate === "string" &&
    typeof value.totalKg === "number" &&
    typeof value.minOrderKg === "number" &&
    typeof value.pricePerKg === "number" &&
    typeof value.deliveryCharge === "number" &&
    typeof value.status === "string"
  );
}

export function OperatorBatchForm({ batchId }: { batchId?: string } = {}) {
  const router = useRouter();
  const submittingRef = useRef(false);
  const today = getBusinessToday();
  const isEditMode = Boolean(batchId);

  const [cropsState, setCropsState] = useState<CropsState>("loading");
  const [crops, setCrops] = useState<Crop[]>([]);
  const [cropsRetryKey, setCropsRetryKey] = useState(0);
  const [batchState, setBatchState] = useState<CropsState>(isEditMode ? "loading" : "ready");
  const [form, setForm] = useState<BatchForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadCrops() {
      setCropsState("loading");

      try {
        const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
        const allCrops: Crop[] = [];
        let page = 1;
        let totalPages = 1;

        while (page <= totalPages && page <= 20) {
          const params = new URLSearchParams({ page: String(page), limit: "100" });
          const { response, unauthorized } = await fetchWithAuth(
            `${base}/api/crops?${params.toString()}`,
            "GET"
          );

          if (unauthorized || !response?.ok) {
            throw new Error("Failed to load crops");
          }

          const body: unknown = await response.json();
          if (!isPlainObject(body) || body.success !== true || !isPlainObject(body.data)) {
            throw new Error("Invalid crops response");
          }

          const list = body.data.crops;
          const pagination = body.data.pagination;
          if (!Array.isArray(list) || !list.every(isCrop)) {
            throw new Error("Invalid crops response");
          }

          allCrops.push(...list.filter((crop) => crop.isActive));
          totalPages = isPlainObject(pagination) && typeof pagination.totalPages === "number"
            ? Math.max(1, pagination.totalPages)
            : 1;
          page += 1;
        }

        if (cancelled) return;
        setCrops(allCrops);
        setCropsState("ready");
      } catch {
        if (cancelled) return;
        setCropsState("error");
      }
    }

    void loadCrops();
    return () => {
      cancelled = true;
    };
  }, [cropsRetryKey]);

  useEffect(() => {
    const currentBatchId = batchId;
    if (!currentBatchId) return;
    let cancelled = false;

    async function loadBatch() {
      setBatchState("loading");
      try {
        const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
        const { response, unauthorized } = await fetchWithAuth(
          `${base}/api/batches/operator/${encodeURIComponent(currentBatchId ?? "")}`,
          "GET"
        );

        if (unauthorized || !response?.ok) {
          throw new Error("Failed to load batch");
        }

        const body: unknown = await response.json();
        if (!isPlainObject(body) || body.success !== true || !isEditableBatch(body.data)) {
          throw new Error("Invalid batch response");
        }

        const record = body.data;
        if (record.status !== "open" || record.hasOrders === true) {
          setBatchState("error");
          return;
        }

        if (cancelled) return;
        setForm({
          cropId: record.cropId,
          title: record.title,
          description: record.description ?? "",
          image: record.image ?? "",
          district: record.district,
          harvestDate: toDateInputValue(record.harvestDate),
          totalKg: String(record.totalKg),
          minOrderKg: String(record.minOrderKg),
          pricePerKg: String(record.pricePerKg),
          deliveryCharge: String(record.deliveryCharge ?? 0),
        });
        setBatchState("ready");
      } catch {
        if (!cancelled) setBatchState("error");
      }
    }

    void loadBatch();
    return () => {
      cancelled = true;
    };
  }, [batchId, cropsRetryKey]);

  function updateField(field: keyof BatchForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (field === "image") setImageFailed(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || verificationRequired) return;

    const validationErrors = validateForm(form, crops, today);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      toast.error(
        isEditMode
          ? "Please fix the highlighted fields before saving."
          : "Please fix the highlighted fields before publishing."
      );
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const base = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
      const editablePayload = {
        title: form.title.trim(),
        description: form.description.trim(),
        harvestDate: form.harvestDate,
        district: form.district.trim(),
        totalKg: Number(form.totalKg),
        minOrderKg: Number(form.minOrderKg),
        pricePerKg: Number(form.pricePerKg),
        deliveryCharge: form.deliveryCharge.trim() === "" ? 0 : Number(form.deliveryCharge),
        image: form.image.trim(),
      };
      const payload = isEditMode ? editablePayload : { cropId: form.cropId, ...editablePayload };

      const { response, unauthorized } = await fetchWithAuth(
        isEditMode ? `${base}/api/batches/${encodeURIComponent(batchId ?? "")}` : `${base}/api/batches`,
        isEditMode ? "PATCH" : "POST",
        payload
      );

      if (unauthorized || !response) {
        toast.error("Your session has expired. Please sign in again.");
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }

      if (response.status === 403) {
        setVerificationRequired(true);
        toast.error("Your operator account must be verified before managing batches.");
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }

      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          isPlainObject(body) && typeof body.message === "string" && body.message.trim()
            ? body.message
            : isEditMode
              ? "Could not save your batch. Please try again."
              : "Could not publish your batch. Please try again.";
        toast.error(message);
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }

      toast.success(isEditMode ? "Batch updated successfully." : "Batch published successfully.");
      router.push("/operator/dashboard/batches");
    } catch {
      toast.error(
        isEditMode
          ? "Network error. Your batch was not saved. Please try again."
          : "Network error. Your batch was not published. Please try again."
      );
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (verificationRequired) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-white px-6 py-12 shadow-sm sm:px-8">
        <div className="mx-auto flex max-w-lg flex-col items-center text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <BadgeCheck className="size-8" aria-hidden="true" />
          </div>
          <h2 className="mt-6 text-2xl font-bold tracking-tight text-stone-900">
            Verification required
          </h2>
          <p className="mt-3 text-sm leading-6 text-stone-500">
            Your operator account must be approved by a KrishiHaat administrator before you can
            publish harvest batches. No batch was created.
          </p>
          <Link
            href="/operator/dashboard/batches"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to My Batches
          </Link>
        </div>
      </section>
    );
  }

  if (isEditMode && batchState === "error") {
    return (
      <section className="rounded-2xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm sm:px-8">
        <div className="mx-auto flex max-w-lg flex-col items-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertCircle className="size-8" aria-hidden="true" />
          </div>
          <h2 className="mt-6 text-2xl font-bold tracking-tight text-stone-900">
            Batch cannot be edited
          </h2>
          <p className="mt-3 text-sm leading-6 text-stone-500">
            This batch is either no longer open or already has associated orders. Batches with
            orders cannot be edited, cancelled, or deleted.
          </p>
          <Link
            href="/operator/dashboard/batches"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to My Batches
          </Link>
        </div>
      </section>
    );
  }

  const selectedCrop = crops.find((crop) => crop._id === form.cropId);
  const totalKg = Number(form.totalKg);
  const pricePerKg = Number(form.pricePerKg);
  const deliveryCharge = Number(form.deliveryCharge);
  const minOrderKg = Number(form.minOrderKg);
  const estimatedValue =
    Number.isFinite(totalKg) && Number.isFinite(pricePerKg) && totalKg > 0 && pricePerKg > 0
      ? totalKg * pricePerKg
      : 0;
  const imageUrl = form.image.trim();
  const showImagePreview = isValidHttpUrl(imageUrl) && !imageFailed;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {isEditMode && batchState === "loading" ? (
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs font-medium text-stone-500">
            <Loader2 className="size-4 animate-spin text-brand-green" aria-hidden="true" />
            Loading batch details...
          </div>
        ) : null}
        <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
              <Sprout className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Crop Information</h2>
              <p className="mt-0.5 text-sm text-stone-500">
                Choose the crop and describe this harvest batch.
              </p>
            </div>
          </div>

          {cropsState === "loading" ? (
            <div className="mt-6 space-y-5" aria-busy="true" aria-live="polite">
              <div className="h-11 animate-pulse rounded-lg bg-stone-100" />
              <div className="h-11 animate-pulse rounded-lg bg-stone-100" />
              <div className="h-24 animate-pulse rounded-lg bg-stone-100" />
            </div>
          ) : cropsState === "error" ? (
            <div className="mt-6 rounded-xl border border-red-100 bg-red-50/60 p-6 text-center">
              <AlertCircle className="mx-auto size-7 text-red-500" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-stone-900">Could not load crops</h3>
              <p className="mt-1 text-xs text-stone-500">
                Active crop options are temporarily unavailable.
              </p>
              <button
                type="button"
                onClick={() => setCropsRetryKey((k) => k + 1)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" /> Retry
              </button>
            </div>
          ) : crops.length === 0 ? (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/60 p-6 text-center">
              <Sprout className="mx-auto size-7 text-amber-600" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-stone-900">No active crops available</h3>
              <p className="mt-1 text-xs text-stone-500">
                An administrator needs to activate crops before batches can be created.
              </p>
              <button
                type="button"
                onClick={() => setCropsRetryKey((k) => k + 1)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" /> Refresh
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-5">
              <div className="space-y-2">
                <Label htmlFor="batch-crop">
                  Crop <span className="text-red-600">*</span>
                </Label>
                <select
                  id="batch-crop"
                  name="cropId"
                  required
                  disabled={isEditMode}
                  value={form.cropId}
                  onChange={(e) => updateField("cropId", e.target.value)}
                  aria-invalid={Boolean(errors.cropId)}
                  aria-describedby={errors.cropId ? "batch-crop-error" : undefined}
                  className="h-11 w-full rounded-lg border border-stone-200 bg-[#f7f8f4]/60 px-3 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-brand-green focus-visible:ring-3 focus-visible:ring-brand-green/20 aria-invalid:border-red-500"
                >
                  <option value="">Select a crop</option>
                  {crops.map((crop) => (
                    <option key={crop._id} value={crop._id}>
                      {crop.name} — {crop.category}
                    </option>
                  ))}
                </select>
                <FieldError id="batch-crop-error" message={errors.cropId} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="batch-title">
                  Batch Title <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="batch-title"
                  name="title"
                  type="text"
                  required
                  maxLength={TITLE_MAX_LENGTH}
                  placeholder="e.g. Fresh Dhaka Tomato Harvest"
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? "batch-title-error" : undefined}
                  className="h-11 border-stone-200 bg-[#f7f8f4]/60"
                />
                <FieldError id="batch-title-error" message={errors.title} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="batch-description">
                  Description <span className="text-red-600">*</span>
                </Label>
                <textarea
                  id="batch-description"
                  name="description"
                  rows={4}
                  required
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  placeholder="Describe quality, growing practices, packaging, and harvest details..."
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={errors.description ? "batch-description-error" : undefined}
                  className="w-full rounded-lg border border-stone-200 bg-[#f7f8f4]/60 px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-stone-400 focus-visible:border-brand-green focus-visible:ring-3 focus-visible:ring-brand-green/20 aria-invalid:border-red-500"
                />
                <FieldError id="batch-description-error" message={errors.description} />
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
              <CalendarDays className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Harvest Details</h2>
              <p className="mt-0.5 text-sm text-stone-500">
                Set the harvest schedule and available quantity.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="batch-harvest-date">
                Harvest Date <span className="text-red-600">*</span>
              </Label>
              <Input
                id="batch-harvest-date"
                name="harvestDate"
                type="date"
                required
                min={today}
                value={form.harvestDate}
                onChange={(e) => updateField("harvestDate", e.target.value)}
                aria-invalid={Boolean(errors.harvestDate)}
                aria-describedby={errors.harvestDate ? "batch-harvest-date-error" : undefined}
                className="h-11 border-stone-200 bg-[#f7f8f4]/60"
              />
              <FieldError id="batch-harvest-date-error" message={errors.harvestDate} />
              <p className="text-xs text-stone-400">Today or a future date only.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="batch-district">
                District <span className="text-red-600">*</span>
              </Label>

              <select
                id="batch-district"
                name="district"
                required
                value={form.district}
                onChange={(e) => updateField("district", e.target.value)}
                aria-invalid={Boolean(errors.district)}
                aria-describedby={
                  errors.district ? "batch-district-error" : undefined
                }
                className="h-11 w-full rounded-md border border-stone-200 bg-[#f7f8f4]/60 px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
              >
                <option value="" disabled>
                  Select your district
                </option>

                <optgroup label="Dhaka Division">
                  {["Dhaka", "Faridpur", "Gazipur", "Gopalganj", "Kishoreganj", "Madaripur", "Manikganj", "Munshiganj", "Narayanganj", "Narsingdi", "Rajbari", "Shariatpur", "Tangail"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>

                <optgroup label="Chattogram Division">
                  {["Bandarban", "Brahmanbaria", "Chandpur", "Chattogram", "Cumilla", "Cox's Bazar", "Feni", "Khagrachhari", "Lakshmipur", "Noakhali", "Rangamati"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>

                <optgroup label="Rajshahi Division">
                  {["Bogura", "Joypurhat", "Naogaon", "Natore", "Chapainawabganj", "Pabna", "Rajshahi", "Sirajganj"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>

                <optgroup label="Khulna Division">
                  {["Bagerhat", "Chuadanga", "Jashore", "Jhenaidah", "Khulna", "Kushtia", "Magura", "Meherpur", "Narail", "Satkhira"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>

                <optgroup label="Barishal Division">
                  {["Barguna", "Barishal", "Bhola", "Jhalokati", "Patuakhali", "Pirojpur"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>

                <optgroup label="Sylhet Division">
                  {["Habiganj", "Moulvibazar", "Sunamganj", "Sylhet"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>

                <optgroup label="Rangpur Division">
                  {["Dinajpur", "Gaibandha", "Kurigram", "Lalmonirhat", "Nilphamari", "Panchagarh", "Rangpur", "Thakurgaon"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>

                <optgroup label="Mymensingh Division">
                  {["Jamalpur", "Mymensingh", "Netrokona", "Sherpur"].map((district) => (
                    <option key={district} value={district}>{district}</option>
                  ))}
                </optgroup>
              </select>

              <FieldError id="batch-district-error" message={errors.district} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="batch-total-kg">
                Total Harvest Quantity (kg) <span className="text-red-600">*</span>
              </Label>
              <Input
                id="batch-total-kg"
                name="totalKg"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0.1"
                required
                placeholder="e.g. 500"
                value={form.totalKg}
                onChange={(e) => updateField("totalKg", e.target.value)}
                aria-invalid={Boolean(errors.totalKg)}
                aria-describedby={errors.totalKg ? "batch-total-kg-error" : undefined}
                className="h-11 border-stone-200 bg-[#f7f8f4]/60"
              />
              <FieldError id="batch-total-kg-error" message={errors.totalKg} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="batch-min-order">
                Minimum Order Quantity (kg) <span className="text-red-600">*</span>
              </Label>
              <Input
                id="batch-min-order"
                name="minOrderKg"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0.1"
                required
                placeholder="e.g. 5"
                value={form.minOrderKg}
                onChange={(e) => updateField("minOrderKg", e.target.value)}
                aria-invalid={Boolean(errors.minOrderKg)}
                aria-describedby={errors.minOrderKg ? "batch-min-order-error" : undefined}
                className="h-11 border-stone-200 bg-[#f7f8f4]/60"
              />
              <FieldError id="batch-min-order-error" message={errors.minOrderKg} />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
              <CircleDollarSign className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Pricing and Delivery</h2>
              <p className="mt-0.5 text-sm text-stone-500">
                Set your per-kg price and delivery charge in BDT.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="batch-price">
                Price per kg (BDT) <span className="text-red-600">*</span>
              </Label>
              <Input
                id="batch-price"
                name="pricePerKg"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                placeholder="e.g. 120"
                value={form.pricePerKg}
                onChange={(e) => updateField("pricePerKg", e.target.value)}
                aria-invalid={Boolean(errors.pricePerKg)}
                aria-describedby={errors.pricePerKg ? "batch-price-error" : undefined}
                className="h-11 border-stone-200 bg-[#f7f8f4]/60"
              />
              <FieldError id="batch-price-error" message={errors.pricePerKg} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="batch-delivery">
                Delivery Charge (BDT)
              </Label>
              <Input
                id="batch-delivery"
                name="deliveryCharge"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="e.g. 50"
                value={form.deliveryCharge}
                onChange={(e) => updateField("deliveryCharge", e.target.value)}
                aria-invalid={Boolean(errors.deliveryCharge)}
                aria-describedby={errors.deliveryCharge ? "batch-delivery-error" : undefined}
                className="h-11 border-stone-200 bg-[#f7f8f4]/60"
              />
              <FieldError id="batch-delivery-error" message={errors.deliveryCharge} />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
              <ImageIcon className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">Batch Image</h2>
              <p className="mt-0.5 text-sm text-stone-500">
                Add a clear photo of your harvest for buyers.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <Label htmlFor="batch-image">
              Image URL <span className="text-red-600">*</span>
            </Label>
            <Input
              id="batch-image"
              name="image"
              type="url"
              required
              placeholder="https://example.com/harvest.jpg"
              value={form.image}
              onChange={(e) => updateField("image", e.target.value)}
              aria-invalid={Boolean(errors.image)}
              aria-describedby={errors.image ? "batch-image-error" : undefined}
              className="h-11 border-stone-200 bg-[#f7f8f4]/60"
            />
            <FieldError id="batch-image-error" message={errors.image} />

            <div className="relative mt-3 flex h-44 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-[#f7f8f4]">
              {showImagePreview ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Batch preview"
                    className="h-full w-full object-cover"
                    onError={() => setImageFailed(true)}
                  />
                  {imageFailed ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f7f8f4] text-stone-400">
                      <ImageIcon className="size-7" aria-hidden="true" />
                      <p className="mt-2 text-xs">Preview unavailable</p>
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="flex flex-col items-center text-stone-400">
                  <ImageIcon className="size-7" aria-hidden="true" />
                  <p className="mt-2 text-xs">Paste a valid image URL to see a live preview</p>
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/operator/dashboard/batches")}
            disabled={submitting}
            className="h-11 rounded-xl border-stone-200 px-5 font-semibold text-stone-700 hover:bg-stone-50"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              submitting ||
              cropsState !== "ready" ||
              crops.length === 0 ||
              (isEditMode && batchState !== "ready")
            }
            className="h-11 rounded-xl bg-brand-green px-6 font-semibold text-white hover:bg-brand-green-dark"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {isEditMode ? "Saving..." : "Publishing..."}
              </>
            ) : isEditMode ? (
              "Save Changes"
            ) : (
              "Publish Batch"
            )}
          </Button>
        </div>
      </form>

      <aside className="xl:sticky xl:top-24 xl:self-start">
        <section className="overflow-hidden rounded-2xl border border-brand-green/15 bg-white shadow-sm">
          <div className="border-b border-brand-green/10 bg-brand-green/[0.05] px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-green text-white">
                <Package className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-stone-900">Live Batch Summary</h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Updates as you fill in your batch details.
                </p>
              </div>
            </div>
          </div>

          <dl className="divide-y divide-stone-100 px-6 text-sm">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-stone-500">Selected Crop</dt>
              <dd className="text-right font-semibold text-stone-800">
                {selectedCrop ? selectedCrop.name : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-stone-500">Total Harvest Quantity</dt>
              <dd className="text-right font-semibold text-stone-800">
                {Number.isFinite(totalKg) && totalKg > 0 ? formatKg(totalKg) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-stone-500">Price per kg</dt>
              <dd className="text-right font-semibold text-stone-800">
                {Number.isFinite(pricePerKg) && pricePerKg > 0 ? formatBdt(pricePerKg) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-stone-500">Estimated Harvest Value</dt>
              <dd className="text-right font-bold text-brand-green">
                {estimatedValue > 0 ? formatBdt(estimatedValue) : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="flex items-center gap-1.5 text-stone-500">
                <Truck className="size-3.5 text-stone-400" aria-hidden="true" />
                Delivery Charge
              </dt>
              <dd className="text-right font-semibold text-stone-800">
                {Number.isFinite(deliveryCharge) && deliveryCharge >= 0
                  ? formatBdt(deliveryCharge)
                  : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-stone-500">Minimum Order Quantity</dt>
              <dd className="text-right font-semibold text-stone-800">
                {Number.isFinite(minOrderKg) && minOrderKg > 0 ? formatKg(minOrderKg) : "—"}
              </dd>
            </div>
          </dl>

          <div className="flex items-start gap-2 border-t border-stone-100 bg-[#f7f8f4] px-6 py-4">
            <Info className="mt-0.5 size-4 shrink-0 text-brand-green" aria-hidden="true" />
            <p className="text-xs leading-5 text-stone-500">
              New batches start as <span className="font-semibold text-stone-700">Open</span>.
              Reserved quantity begins at 0 kg and inventory updates automatically as buyers place
              pre-orders.
            </p>
          </div>
        </section>
      </aside>
    </div>
  );
}
