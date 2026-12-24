function MarketplaceCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-white shadow-sm" aria-hidden="true">
      <div className="aspect-[4/3] animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-20 animate-pulse rounded bg-muted" />
        <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
        <div className="mt-4 space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        </div>
        <div className="flex items-end justify-between border-t border-border/70 pt-4">
          <div className="space-y-2">
            <div className="h-3 w-12 animate-pulse rounded bg-muted" />
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-4 w-20 animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}

export default function BatchesLoading() {
  return (
    <div className="bg-background" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading harvests...</span>
      <section className="border-b border-border/70 bg-white" aria-hidden="true">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="h-3 w-40 animate-pulse rounded bg-muted" />
          <div className="mt-4 h-10 w-full max-w-md animate-pulse rounded bg-muted" />
          <div className="mt-5 h-5 w-full max-w-xl animate-pulse rounded bg-muted" />
          <div className="mt-2 h-5 w-full max-w-lg animate-pulse rounded bg-muted" />
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16" aria-hidden="true">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-4 w-36 animate-pulse rounded bg-muted" />
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 12 }).map((_, index) => (
            <MarketplaceCardSkeleton key={index} />
          ))}
        </div>
      </section>
    </div>
  );
}
