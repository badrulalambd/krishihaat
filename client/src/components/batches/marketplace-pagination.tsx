
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MarketplacePaginationProps = {
  currentPage: number;
  totalPages: number;
  currentParams: string;
};

type PageItem = number | "ellipsis";

function getPageItems(
  currentPage: number,
  totalPages: number
): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "ellipsis", totalPages];
  }

  if (currentPage >= totalPages - 3) {
    return [
      1,
      "ellipsis",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [
    1,
    "ellipsis",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis",
    totalPages,
  ];
}

function buildPageUrl(currentParams: string, page: number): string {
  const params = new URLSearchParams(currentParams);
  params.set("page", String(page));

  return `/batches?${params.toString()}`;
}

export function MarketplacePagination({
  currentPage,
  totalPages,
  currentParams,
}: MarketplacePaginationProps) {
  if (
    !Number.isSafeInteger(currentPage) ||
    !Number.isSafeInteger(totalPages) ||
    totalPages <= 1 ||
    currentPage < 1 ||
    currentPage > totalPages
  ) {
    return null;
  }

  const pageItems = getPageItems(currentPage, totalPages);

  const pageLinkClass = cn(
    buttonVariants({ variant: "outline", size: "icon" }),
    "size-9"
  );

  return (
    <nav
      aria-label="Marketplace pagination"
      className="mt-10 flex flex-wrap items-center justify-center gap-2"
    >
      {currentPage > 1 ? (
        <Link
          href={buildPageUrl(currentParams, currentPage - 1)}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "gap-1"
          )}
          aria-label="Go to previous page"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span>Previous</span>
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "pointer-events-none gap-1 opacity-50"
          )}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span>Previous</span>
        </span>
      )}

      <div className="flex items-center gap-1">
        {pageItems.map((item, index) =>
          item === "ellipsis" ? (
            <span
              key={`ellipsis-${index}`}
              className="flex size-9 items-center justify-center text-sm text-muted-foreground"
              aria-hidden="true"
            >
              ...
            </span>
          ) : (
            <Link
              key={item}
              href={buildPageUrl(currentParams, item)}
              aria-label={`Go to page ${item}`}
              aria-current={item === currentPage ? "page" : undefined}
              className={cn(
                pageLinkClass,
                item === currentPage &&
                  "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              )}
            >
              {item}
            </Link>
          )
        )}
      </div>

      {currentPage < totalPages ? (
        <Link
          href={buildPageUrl(currentParams, currentPage + 1)}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "gap-1"
          )}
          aria-label="Go to next page"
        >
          <span>Next</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "pointer-events-none gap-1 opacity-50"
          )}
        >
          <span>Next</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
