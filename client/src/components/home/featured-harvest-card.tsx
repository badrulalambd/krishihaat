
import Link from "next/link";
import { CalendarDays, MapPin, Package } from "lucide-react";

export type FeaturedBatch = {
  _id: string;
  title: string;
  cropName: string;
  category: string;
  image: string;
  district: string;
  harvestDate: string;
  availableKg: number;
  reservedKg: number;
  pricePerKg: number;
  minOrderKg: number;
};

function formatHarvestDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Harvest date unavailable";
  }

  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatPrice(value: number) {
  if (!Number.isFinite(value)) return "Price unavailable";

  return `৳${value.toLocaleString("en-BD")} / kg`;
}

export function FeaturedHarvestCard({
  batch,
}: {
  batch: FeaturedBatch;
}) {
  const available = Math.max(0, batch.availableKg - batch.reservedKg);
  const isOutOfStock = available <= 0 || available < batch.minOrderKg;

  const cardContent = (
    <>
      {/* Image */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element -- batch images come from operator-provided URLs across domains */}
        <img
          src={batch.image}
          alt={batch.title || batch.cropName}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />

        {/* Category and availability badges */}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="inline-flex rounded-full border border-white/30 bg-white/92 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur">
            {batch.category}
          </span>

          {isOutOfStock ? (
            <span className="inline-flex rounded-full border border-amber-300/70 bg-amber-50/95 px-2.5 py-1 text-xs font-semibold text-amber-900 shadow-sm backdrop-blur">
              Out of stock
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/95 px-2.5 py-1 text-xs font-semibold text-emerald-700 shadow-sm backdrop-blur">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Available
            </span>
          )}
        </div>
      </div>

      {/* Card content */}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium tracking-wide text-primary uppercase">
          {batch.cropName}
        </p>

        <h3 className="mt-2 line-clamp-2 text-lg font-semibold tracking-tight text-foreground">
          {batch.title}
        </h3>

        <div className="mt-4 space-y-2 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <MapPin
              className="size-4 shrink-0 text-primary/80"
              aria-hidden="true"
            />
            <span>{batch.district}</span>
          </p>

          <p className="flex items-center gap-2">
            <CalendarDays
              className="size-4 shrink-0 text-primary/80"
              aria-hidden="true"
            />
            <span>
              Harvest: {formatHarvestDate(batch.harvestDate)}
            </span>
          </p>

          <p className="flex items-center gap-2">
            <Package
              className="size-4 shrink-0 text-primary/80"
              aria-hidden="true"
            />
            <span>
              {available.toLocaleString("en-BD")} kg available
            </span>
          </p>
        </div>

        {/* Price and details */}
        <div className="mt-5 flex items-end justify-between gap-3 border-t border-border/70 pt-4">
          <div>
            <p className="text-xs text-muted-foreground">Price</p>
            <p className="text-base font-semibold text-foreground">
              {formatPrice(batch.pricePerKg)}
            </p>
          </div>

          <span className="text-sm font-medium text-primary">
            {isOutOfStock ? "Unavailable" : "View details"}
          </span>
        </div>
      </div>
    </>
  );

  const cardClassName =
    "group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md";

  if (isOutOfStock) {
    return (
      <div className={`${cardClassName} cursor-not-allowed`} aria-disabled="true">
        {cardContent}
      </div>
    );
  }

  return (
    <Link
      href={`/batches/${batch._id}`}
      className={`${cardClassName} focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50`}
    >
      {cardContent}
    </Link>
  );
}
