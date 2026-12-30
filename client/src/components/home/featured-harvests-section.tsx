
import Link from "next/link";
import { ArrowRight, PackageOpen } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FeaturedHarvestCard, type FeaturedBatch } from "./featured-harvest-card";

type BatchesApiResponse = {
  success: boolean;
  message?: string;
  data?: {
    batches?: FeaturedBatch[];
  };
};

async function getFeaturedBatches(): Promise<{
  batches: FeaturedBatch[];
  error: boolean;
}> {
  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  try {
    const response = await fetch(
      `${baseUrl}/api/batches?limit=6&sort=newest&availableOnly=true`,
      {
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return { batches: [], error: true };
    }

    const payload = (await response.json()) as BatchesApiResponse;

    if (payload?.success !== true) {
      return { batches: [], error: true };
    }

    const batches = Array.isArray(payload?.data?.batches)
      ? payload.data.batches
      : [];

    return { batches, error: false };
  } catch {
    return { batches: [], error: true };
  }
}

function FeaturedHarvestsSkeleton() {
  return (
    <div
      className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-3"
      aria-hidden="true"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm"
        >
          <div className="aspect-[4/3] animate-pulse bg-muted" />

          <div className="space-y-3 p-5">
            <div className="h-3 w-20 animate-pulse rounded bg-muted" />
            <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-4 w-full animate-pulse rounded bg-muted" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FeaturedHarvestsFallback() {
  return (
    <section
      className="bg-white"
      aria-labelledby="featured-harvests-heading"
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">
              Featured harvests
            </p>

            <h2
              id="featured-harvests-heading"
              className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
            >
              Fresh listings from the marketplace
            </h2>

            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Explore real open harvests available for pre-order from verified
              operators.
            </p>
          </div>
        </div>

        <FeaturedHarvestsSkeleton />
      </div>
    </section>
  );
}

export async function FeaturedHarvestsSection() {
  const { batches, error } = await getFeaturedBatches();

  return (
    <section
      className="bg-white"
      aria-labelledby="featured-harvests-heading"
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">
              Featured harvests
            </p>

            <h2
              id="featured-harvests-heading"
              className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
            >
              Open Harvest Batches
            </h2>

            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Explore real open harvests available for pre-order from verified
              operators.
            </p>
          </div>

          <Link
            href="/batches"
            className={cn(
              buttonVariants({ variant: "outline", size: "default" }),
              "w-fit"
            )}
          >
            View All Harvests
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {batches.length > 0 ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {batches.map((batch) => (
              <FeaturedHarvestCard key={batch._id} batch={batch} />
            ))}
          </div>
        ) : (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-background px-6 py-12 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <PackageOpen className="size-6" aria-hidden="true" />
            </div>

            <h3 className="mt-4 text-lg font-semibold text-foreground">
              {error
                ? "Harvests are unavailable right now"
                : "No open harvests yet"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              {error
                ? "We couldn't load featured harvests at the moment. Please check back soon or browse the harvest page."
                : "New harvest listings will appear here when operators publish available batches."}
            </p>

            <Link
              href="/batches"
              className={cn(
                buttonVariants({ variant: "default", size: "default" }),
                "mt-6"
              )}
            >
              Browse Harvests
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
