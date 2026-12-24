import Link from "next/link";
import { PackageOpen, RefreshCcw } from "lucide-react";
import {
  FeaturedHarvestCard,
  type FeaturedBatch,
} from "@/components/home/featured-harvest-card";
import { MarketplaceFilters } from "@/components/batches/marketplace-filters";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 100;
const DEFAULT_SORT = "newest";

const ALLOWED_CATEGORIES = new Set([
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
]);

const ALLOWED_SORTS = new Set([
  "newest",
  "oldest",
  "price-low",
  "price-high",
  "harvest-date",
]);

type RawSearchParams = Record<string, string | string[] | undefined>;

type BatchPagination = {
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
};

type BatchesApiResponse = {
  success: boolean;
  message?: string;
  data?: {
    batches?: FeaturedBatch[];
    pagination?: BatchPagination;
  };
};

type BatchesResult =
  | {
      status: "success";
      batches: FeaturedBatch[];
      pagination: BatchPagination;
    }
  | { status: "error" };

function firstParam(
  value: string | string[] | undefined
): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;

  if (typeof raw !== "string") {
    return undefined;
  }

  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parsePositiveInteger(
  value: string | undefined,
  fallback: number,
  max?: number
): number {
  if (!value || !/^[1-9]\d*$/.test(value)) {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return fallback;
  }

  if (max !== undefined && parsed > max) {
    return fallback;
  }

  return parsed;
}

function parseNonNegativePrice(
  value: string | undefined
): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return undefined;
  }

  return parsed;
}

function isValidObjectId(value: string | undefined): boolean {
  return Boolean(value && /^[a-fA-F0-9]{24}$/.test(value));
}

function isValidPagination(
  value: BatchPagination | undefined
): value is BatchPagination {
  if (!value) {
    return false;
  }

  const { totalCount, currentPage, pageSize, totalPages } = value;

  return (
    Number.isSafeInteger(totalCount) &&
    totalCount >= 0 &&
    Number.isSafeInteger(currentPage) &&
    currentPage >= 1 &&
    Number.isSafeInteger(pageSize) &&
    pageSize >= 1 &&
    pageSize <= MAX_LIMIT &&
    Number.isSafeInteger(totalPages) &&
    totalPages >= 0
  );
}

function buildApiSearchParams(
  raw: RawSearchParams
): URLSearchParams {
  const params = new URLSearchParams();

  params.set(
    "page",
    String(parsePositiveInteger(firstParam(raw.page), DEFAULT_PAGE))
  );

  params.set(
    "limit",
    String(
      parsePositiveInteger(
        firstParam(raw.limit),
        DEFAULT_LIMIT,
        MAX_LIMIT
      )
    )
  );

  const sort = firstParam(raw.sort);

  params.set(
    "sort",
    sort && ALLOWED_SORTS.has(sort) ? sort : DEFAULT_SORT
  );

  const search = firstParam(raw.search);

  if (search) {
    params.set("search", search.slice(0, 150));
  }

  const category = firstParam(raw.category);

  if (category && ALLOWED_CATEGORIES.has(category)) {
    params.set("category", category);
  }

  const district = firstParam(raw.district);

  if (district) {
    params.set("district", district.slice(0, 100));
  }

  const cropId = firstParam(raw.cropId);

  if (cropId && isValidObjectId(cropId)) {
    params.set("cropId", cropId);
  }

  const minPrice = parseNonNegativePrice(
    firstParam(raw.minPrice)
  );

  const maxPrice = parseNonNegativePrice(
    firstParam(raw.maxPrice)
  );

  const hasValidPriceRange =
    minPrice === undefined ||
    maxPrice === undefined ||
    minPrice <= maxPrice;

  if (minPrice !== undefined && hasValidPriceRange) {
    params.set("minPrice", String(minPrice));
  }

  if (maxPrice !== undefined && hasValidPriceRange) {
    params.set("maxPrice", String(maxPrice));
  }

  return params;
}

function hasActiveFilters(params: URLSearchParams): boolean {
  const nonFilterParams = new Set(["page", "limit", "sort"]);

  return Array.from(params.keys()).some(
    (key) => !nonFilterParams.has(key)
  );
}

async function getBatches(
  params: URLSearchParams
): Promise<BatchesResult> {
  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  try {
    const response = await fetch(
      `${baseUrl}/api/batches?${params.toString()}`,
      {
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return { status: "error" };
    }

    const payload =
      (await response.json()) as BatchesApiResponse;

    if (
      payload?.success !== true ||
      !Array.isArray(payload.data?.batches)
    ) {
      return { status: "error" };
    }

    const batches = payload.data.batches;
    const rawPagination = payload.data.pagination;

    const pageSize = parsePositiveInteger(
      params.get("limit") ?? undefined,
      DEFAULT_LIMIT,
      MAX_LIMIT
    );

    const currentPage = parsePositiveInteger(
      params.get("page") ?? undefined,
      DEFAULT_PAGE
    );

    const pagination: BatchPagination = isValidPagination(
      rawPagination
    )
      ? rawPagination
      : {
          totalCount: batches.length,
          currentPage,
          pageSize,
          totalPages:
            batches.length > 0
              ? Math.ceil(batches.length / pageSize)
              : 0,
        };

    return {
      status: "success",
      batches,
      pagination,
    };
  } catch {
    return { status: "error" };
  }
}

export default async function BatchesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const rawParams = await searchParams;

  const apiParams = buildApiSearchParams(rawParams);

  const result = await getBatches(apiParams);

  const filtersApplied = hasActiveFilters(apiParams);

  const initialFilterValues = {
    search: apiParams.get("search") ?? "",
    category: apiParams.get("category") ?? "",
    district: apiParams.get("district") ?? "",
    minPrice: apiParams.get("minPrice") ?? "",
    maxPrice: apiParams.get("maxPrice") ?? "",
    sort: apiParams.get("sort") ?? DEFAULT_SORT,
  };

  return (
    <div className="bg-background">
      {/* Hero section */}
      <section className="border-b border-border/70 bg-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">
            KrishiHaat Marketplace
          </p>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Explore Fresh Harvests
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Browse upcoming produce from verified local operators.
            See real availability, harvest dates, and pricing before
            you pre-order.
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1.5 text-sm text-foreground">
            <span
              className="size-1.5 rounded-full bg-brand-gold"
              aria-hidden="true"
            />
            Open batches with available inventory
          </div>
        </div>
      </section>

      {/* Marketplace section */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        {/* Interactive filters */}
        <MarketplaceFilters
          key={apiParams.toString()}
          currentParams={apiParams.toString()}
          initialValues={initialFilterValues}
        />

        {/* Results heading */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Marketplace Harvests
            </h2>

            {result.status === "success" && (
              <p
                className="mt-2 text-sm text-muted-foreground"
                aria-live="polite"
              >
                {result.pagination.totalCount.toLocaleString("en-BD")}{" "}
                {result.pagination.totalCount === 1
                  ? "harvest"
                  : "harvests"}{" "}
                available
              </p>
            )}
          </div>

          {filtersApplied && result.status === "success" && (
            <Link
              href="/batches"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <RefreshCcw
                className="size-4"
                aria-hidden="true"
              />
              Clear filters
            </Link>
          )}
        </div>

        {/* Error state */}
        {result.status === "error" ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <PackageOpen className="size-6" aria-hidden="true" />
            </div>

            <h3 className="mt-4 text-lg font-semibold text-foreground">
              Harvests are unavailable right now
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              We couldn&apos;t load the marketplace at the moment.
              Please check back shortly.
            </p>

            <Link
              href="/batches"
              className={cn(
                buttonVariants({
                  variant: "outline",
                  size: "default",
                }),
                "mt-6"
              )}
            >
              Try again
            </Link>
          </div>
        ) : result.batches.length > 0 ? (
          /* Harvest cards */
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {result.batches.map((batch) => (
              <FeaturedHarvestCard
                key={batch._id}
                batch={batch}
              />
            ))}
          </div>
        ) : (
          /* Empty state */
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <PackageOpen className="size-6" aria-hidden="true" />
            </div>

            <h3 className="mt-4 text-lg font-semibold text-foreground">
              {filtersApplied
                ? "No harvests match your filters"
                : "No open harvests yet"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              {filtersApplied
                ? "Try clearing filters or checking back as new batches are published."
                : "New harvest listings will appear here when operators publish available batches."}
            </p>

            {filtersApplied && (
              <Link
                href="/batches"
                className={cn(
                  buttonVariants({
                    variant: "default",
                    size: "default",
                  }),
                  "mt-6"
                )}
              >
                Clear filters
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}