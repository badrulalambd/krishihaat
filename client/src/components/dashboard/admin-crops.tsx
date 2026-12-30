"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Leaf,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { NEXT_PUBLIC_API_URL, fetchWithAuth, getApiErrorMessage, isPlainObject } from "@/lib/api-auth";

type Crop = {
  _id: string;
  name: string;
  category: string;
  season: string;
  description: string;
  image: string;
  isActive: boolean;
  createdAt?: string;
};

type Pagination = {
  totalItems: number;
  currentPage: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type LoadState = "loading" | "ready" | "error" | "unauthorized" | "forbidden";

type Feedback = { tone: "success" | "error"; message: string };

const API_BASE = NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
const PAGE_SIZE = 10;
// 3 MB keeps the base64 JSON payload safely under common Vercel serverless request limits.
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
] as const;

function isCrop(value: unknown): value is Crop {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v._id === "string" &&
    typeof v.name === "string" &&
    typeof v.category === "string" &&
    typeof v.image === "string" &&
    typeof v.isActive === "boolean" &&
    (v.season === undefined || typeof v.season === "string") &&
    (v.description === undefined || typeof v.description === "string")
  );
}

function isCropListData(value: unknown): value is { crops: Crop[]; pagination: Pagination } {
  if (!isPlainObject(value) || !Array.isArray(value.crops) || !isPlainObject(value.pagination)) {
    return false;
  }
  const p = value.pagination;
  return (
    value.crops.every(isCrop) &&
    typeof p.totalItems === "number" &&
    typeof p.currentPage === "number" &&
    typeof p.totalPages === "number" &&
    typeof p.hasNextPage === "boolean" &&
    typeof p.hasPreviousPage === "boolean"
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the selected image"));
      }
    };
    reader.onerror = () => reject(new Error("Could not read the selected image"));
    reader.readAsDataURL(file);
  });
}

function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

type FormValues = {
  name: string;
  category: string;
  season: string;
  description: string;
};

const EMPTY_FORM: FormValues = {
  name: "",
  category: "Fruit",
  season: "",
  description: "",
};

function CropFormDialog({
  open,
  onOpenChange,
  crop,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crop: Crop | null;
  onSaved: (message: string) => void;
}) {
  const isEdit = crop !== null;
  const [form, setForm] = useState<FormValues>(() =>
    crop
      ? {
          name: crop.name,
          category: crop.category,
          season: crop.season ?? "",
          description: crop.description ?? "",
        }
      : EMPTY_FORM
  );
  const [file, setFile] = useState<File | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues | "image", string>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const previewUrl = objectUrl ?? crop?.image ?? "";

  function setField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError("");
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setFormError("");
    setErrors((prev) => ({ ...prev, image: undefined }));

    if (objectUrl) URL.revokeObjectURL(objectUrl);

    if (!selected) {
      setFile(null);
      setObjectUrl(null);
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.has(selected.type)) {
      setFile(null);
      setObjectUrl(null);
      setErrors((prev) => ({
        ...prev,
        image: "Choose a JPEG, PNG, WebP, or GIF image.",
      }));
      return;
    }

    if (selected.size > MAX_IMAGE_BYTES) {
      setFile(null);
      setObjectUrl(null);
      setErrors((prev) => ({ ...prev, image: "Image must be 3 MB or smaller." }));
      return;
    }

    setFile(selected);
    setObjectUrl(URL.createObjectURL(selected));
  }

  async function uploadImage(selected: File): Promise<string> {
    const dataUrl = await readFileAsDataUrl(selected);
    const { response, unauthorized } = await fetchWithAuth(
      `${API_BASE}/api/crops/upload-image`,
      { method: "POST", body: { dataUrl } }
    );

    if (unauthorized || !response) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    const body: unknown = await response.json().catch(() => null);
    if (!response.ok || !isPlainObject(body) || body.success !== true) {
      throw new Error(getApiErrorMessage(body, "Image upload failed"));
    }

    const data = isPlainObject(body.data) ? body.data : null;
    const url = typeof data?.url === "string" ? data.url : "";
    if (!isValidHttpUrl(url)) {
      throw new Error("Image upload did not return a valid URL");
    }

    return url;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: Partial<Record<keyof FormValues | "image", string>> = {};
    if (!form.name.trim()) nextErrors.name = "Crop name is required.";
    if (!CATEGORIES.includes(form.category as (typeof CATEGORIES)[number])) {
      nextErrors.category = "Choose a valid category.";
    }
    if (!isEdit && !file) nextErrors.image = "Upload an image for this crop.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const imageUrl = file
        ? await uploadImage(file)
        : crop
          ? crop.image
          : "";

      const payload = {
        name: form.name.trim(),
        category: form.category,
        season: form.season.trim(),
        description: form.description.trim(),
        image: imageUrl,
      };

      const { response, unauthorized } = await fetchWithAuth(
        isEdit ? `${API_BASE}/api/crops/${crop._id}` : `${API_BASE}/api/crops`,
        { method: isEdit ? "PATCH" : "POST", body: payload }
      );

      if (unauthorized || !response) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !isPlainObject(body) || body.success !== true) {
        throw new Error(
          getApiErrorMessage(body, isEdit ? "Could not update crop" : "Could not add crop")
        );
      }

      onSaved(isEdit ? "Crop updated successfully." : "Crop added successfully.");
      onOpenChange(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (submitting && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-stone-950/40 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl outline-none sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-stone-900">
                {isEdit ? "Edit Crop" : "Add a Crop"}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-stone-500">
                {isEdit
                  ? "Update crop details and image. Leave the image unchanged if you don't want to replace it."
                  : "Add a new crop to the catalog. New crops are active by default."}
              </Dialog.Description>
            </div>
            <Dialog.Close
              disabled={submitting}
              aria-label="Close dialog"
              className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="crop-name" className="block text-sm font-semibold text-stone-700">
                Crop Name
              </label>
              <input
                id="crop-name"
                type="text"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="e.g. Amrapali Mango"
                maxLength={100}
                disabled={submitting}
                aria-invalid={Boolean(errors.name)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15 disabled:bg-stone-50"
              />
              {errors.name && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="crop-category" className="block text-sm font-semibold text-stone-700">
                Category
              </label>
              <select
                id="crop-category"
                value={form.category}
                onChange={(e) => setField("category", e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(errors.category)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15 disabled:bg-stone-50"
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.category}</p>
              )}
            </div>

            <div>
              <label htmlFor="crop-season" className="block text-sm font-semibold text-stone-700">
                Season
              </label>
              <input
                id="crop-season"
                type="text"
                value={form.season}
                onChange={(e) => setField("season", e.target.value)}
                placeholder="e.g. June to August"
                maxLength={120}
                disabled={submitting}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15 disabled:bg-stone-50"
              />
            </div>

            <div>
              <label htmlFor="crop-description" className="block text-sm font-semibold text-stone-700">
                Description
              </label>
              <textarea
                id="crop-description"
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Short description of this crop..."
                rows={3}
                maxLength={1000}
                disabled={submitting}
                className="mt-1.5 w-full resize-none rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15 disabled:bg-stone-50"
              />
            </div>

            <div>
              <span className="block text-sm font-semibold text-stone-700">Upload Image</span>
              <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-[#f7f8f4]">
                  {(isValidHttpUrl(previewUrl) || previewUrl.startsWith("blob:")) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt="Crop image preview"
                      className="size-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="size-7 text-stone-300" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="crop-image"
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 ${
                      submitting ? "pointer-events-none opacity-60" : ""
                    }`}
                  >
                    <Upload className="size-4 text-brand-green" aria-hidden="true" />
                    {file ? "Change image" : isEdit ? "Replace image" : "Choose image"}
                  </label>
                  <input
                    ref={fileInputRef}
                    id="crop-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    disabled={submitting}
                    aria-invalid={Boolean(errors.image)}
                    className="sr-only"
                  />
                  <p className="mt-2 text-xs text-stone-500">
                    {file ? file.name : "JPEG, PNG, WebP or GIF, up to 3 MB."}
                  </p>
                </div>
              </div>
              {errors.image && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.image}</p>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 border-t border-stone-100 pt-5">
              <Dialog.Close
                disabled={submitting}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </Dialog.Close>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-green px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-green-dark disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                {submitting ? "Saving..." : isEdit ? "Update" : "Add Crop"}
              </button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AdminCrops() {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCrop, setEditingCrop] = useState<Crop | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Crop | null>(null);
  const [rowActionId, setRowActionId] = useState<string | null>(null);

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
      setState("loading");
      setErrorMessage("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (search) params.set("search", search);

        const { response, unauthorized } = await fetchWithAuth(
          `${API_BASE}/api/crops/admin?${params.toString()}`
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
          throw new Error(getApiErrorMessage(body, "Failed to load crops"));
        }

        const body: unknown = await response.json();
        if (!isPlainObject(body) || body.success !== true || !isCropListData(body.data)) {
          throw new Error("Invalid crops response");
        }

        if (cancelled) return;
        setCrops(body.data.crops);
        setPagination(body.data.pagination);
        setState("ready");
      } catch (error) {
        if (cancelled) return;
        setErrorMessage(error instanceof Error ? error.message : "Could not load crops.");
        setState("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [page, search, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  function handleSaved(message: string) {
    setFeedback({ tone: "success", message });
    reload();
  }

  function openAdd() {
    setEditingCrop(null);
    setFeedback(null);
    setFormOpen(true);
  }

  function openEdit(crop: Crop) {
    setEditingCrop(crop);
    setFeedback(null);
    setFormOpen(true);
  }

  async function handleToggleActive(crop: Crop) {
    if (rowActionId) return;
    setRowActionId(crop._id);
    setFeedback(null);

    try {
      const action = crop.isActive ? "deactivate" : "reactivate";
      const { response, unauthorized } = await fetchWithAuth(
        `${API_BASE}/api/crops/${crop._id}/${action}`,
        { method: "PATCH" }
      );

      if (unauthorized || !response) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !isPlainObject(body) || body.success !== true) {
        throw new Error(getApiErrorMessage(body, "Could not update crop status"));
      }

      const updated = isPlainObject(body.data) && isCrop(body.data) ? body.data : null;
      setCrops((prev) =>
        prev.map((item) =>
          item._id === crop._id
            ? { ...item, isActive: updated ? updated.isActive : !crop.isActive }
            : item
        )
      );
      setFeedback({
        tone: "success",
        message: `Crop ${crop.isActive ? "deactivated" : "activated"} successfully.`,
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: error instanceof Error ? error.message : "Could not update crop status.",
      });
    } finally {
      setRowActionId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || rowActionId) return;
    const target = deleteTarget;
    setRowActionId(target._id);
    setFeedback(null);

    try {
      const { response, unauthorized } = await fetchWithAuth(
        `${API_BASE}/api/crops/${target._id}`,
        { method: "DELETE" }
      );

      if (unauthorized || !response) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !isPlainObject(body) || body.success !== true) {
        throw new Error(getApiErrorMessage(body, "Could not delete crop"));
      }

      setDeleteTarget(null);
      setFeedback({ tone: "success", message: "Crop deleted successfully." });
      reload();
    } catch (error) {
      setDeleteTarget(null);
      setFeedback({
        tone: "error",
        message: error instanceof Error ? error.message : "Could not delete crop.",
      });
    } finally {
      setRowActionId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8">
        <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-brand-green/[0.045] blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-green/5 px-3 py-1.5 text-xs font-semibold text-brand-green">
              <Leaf className="size-3.5" aria-hidden="true" />
              Catalog management
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              Manage Crops
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
              Add, edit, activate, or retire crops available to operators when creating harvest batches.
            </p>
          </div>

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-green px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-green-dark"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add a Crop
          </button>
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
        <div className="flex flex-col gap-3 border-b border-stone-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold text-stone-900">All Crops</h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Including inactive crops. Search by crop name.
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
              placeholder="Search crops..."
              aria-label="Search crops by name"
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 outline-none transition-colors focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
            />
          </div>
        </div>

        {state === "loading" ? (
          <div className="space-y-3 p-6" aria-busy="true" aria-live="polite">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="size-12 animate-pulse rounded-xl bg-stone-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-stone-100" />
                  <div className="h-3 w-64 animate-pulse rounded bg-stone-100" />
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
            <p className="mt-1 text-sm text-stone-500">Only administrators can manage crops.</p>
          </div>
        ) : state === "error" ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertCircle className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">Unable to load crops</h3>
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
        ) : crops.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-green/5 text-brand-green">
              <Leaf className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-stone-900">
              {search ? "No matching crops" : "No crops yet"}
            </h3>
            <p className="mt-2 text-sm text-stone-500">
              {search
                ? `No crops match "${search}". Try another search term.`
                : "Add your first crop to get started."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-sm">
                <thead>
                  <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <th className="px-6 py-4">Crop</th>
                    <th className="px-4 py-4">Category</th>
                    <th className="px-4 py-4">Season</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {crops.map((crop) => (
                    <tr key={crop._id} className="transition-colors hover:bg-stone-50/60">
                      <td className="px-6 py-4">
                        <div className="flex items-start gap-3.5">
                          <div className="size-14 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-[#f7f8f4]">
                            {isValidHttpUrl(crop.image) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={crop.image}
                                alt={crop.name}
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center text-stone-300">
                                <ImagePlus className="size-5" aria-hidden="true" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 pt-0.5">
                            <p className="font-semibold capitalize text-stone-900">{crop.name}</p>
                            <p className="mt-1 max-w-md text-xs leading-5 text-stone-500">
                              {crop.description?.trim() || "No description provided."}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span className="inline-flex rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
                          {crop.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-stone-600">
                        {crop.season?.trim() || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                            crop.isActive
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                              : "bg-stone-100 text-stone-500 ring-stone-500/15"
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              crop.isActive ? "bg-emerald-500" : "bg-stone-400"
                            }`}
                            aria-hidden="true"
                          />
                          {crop.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(crop)}
                            disabled={Boolean(rowActionId)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(crop)}
                            disabled={Boolean(rowActionId)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                              crop.isActive
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-brand-green/20 bg-brand-green/5 text-brand-green hover:bg-brand-green/10"
                            }`}
                          >
                            {rowActionId === crop._id && (
                              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                            )}
                            {crop.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setDeleteTarget(crop);
                            }}
                            disabled={Boolean(rowActionId)}
                            aria-label={`Delete ${crop.name}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex flex-col gap-3 border-t border-stone-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-stone-500">
                  Showing page {pagination.currentPage} of {pagination.totalPages} ·{" "}
                  {pagination.totalItems} crop{pagination.totalItems === 1 ? "" : "s"}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={!pagination.hasPreviousPage}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="size-3.5" aria-hidden="true" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={!pagination.hasNextPage}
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

      {formOpen && (
        <CropFormDialog
          key={editingCrop ? `edit-${editingCrop._id}` : "add-crop"}
          open={formOpen}
          onOpenChange={setFormOpen}
          crop={editingCrop}
          onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !rowActionId) setDeleteTarget(null);
        }}
        title="Delete crop?"
        description={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.name}"? Crops referenced by existing batches cannot be deleted and must be deactivated instead.`
            : "Are you sure you want to delete this crop?"
        }
        confirmLabel="Confirm"
        cancelLabel="Cancel"
        tone="danger"
        processing={Boolean(rowActionId)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
