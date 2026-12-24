"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, RotateCcw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type MarketplaceFilterValues = {
  search: string;
  category: string;
  district: string;
  minPrice: string;
  maxPrice: string;
  sort: string;
};

type MarketplaceFiltersProps = {
  currentParams: string;
  initialValues: MarketplaceFilterValues;
};

const CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
  { value: "harvest-date", label: "Harvest date" },
];

const fieldClassName =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function MarketplaceFilters({
  currentParams,
  initialValues,
}: MarketplaceFiltersProps) {
  const router = useRouter();
  const [priceError, setPriceError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPriceError("");

    const formData = new FormData(event.currentTarget);

    const minPrice = String(formData.get("minPrice") ?? "").trim();
    const maxPrice = String(formData.get("maxPrice") ?? "").trim();

    if (
      minPrice !== "" &&
      maxPrice !== "" &&
      Number(minPrice) > Number(maxPrice)
    ) {
      setPriceError("Minimum price cannot exceed maximum price.");
      return;
    }

    const params = new URLSearchParams(currentParams);

    const filterFields = [
      "search",
      "category",
      "district",
      "minPrice",
      "maxPrice",
      "sort",
    ] as const;

    for (const field of filterFields) {
      const value = String(formData.get(field) ?? "").trim();

      if (value) {
        params.set(field, value);
      } else {
        params.delete(field);
      }
    }

    // Always return to the first page after changing filters.
    params.set("page", "1");

    router.push(`/batches?${params.toString()}`, { scroll: false });
  }

  function handleReset() {
    router.push("/batches", { scroll: false });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-10 rounded-2xl border border-border/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-5 flex items-center gap-2">
        <SlidersHorizontal className="size-5 text-primary" aria-hidden="true" />
        <h3 className="text-lg font-semibold text-foreground">
          Find Your Harvest
        </h3>
      </div>

      {/* Search */}
      <div className="mb-5">
        <label
          htmlFor="batch-search"
          className="mb-2 block text-sm font-medium text-foreground"
        >
          Search harvests
        </label>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />

          <Input
            id="batch-search"
            name="search"
            type="search"
            placeholder="Search by crop, harvest title, district or operator..."
            defaultValue={initialValues.search}
            maxLength={150}
            className="h-11 pl-10"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="batch-category"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Crop category
          </label>

          <select
            id="batch-category"
            name="category"
            defaultValue={initialValues.category}
            className={fieldClassName}
          >
            <option value="">All categories</option>

            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="batch-district"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            District
          </label>

          <Input
            id="batch-district"
            name="district"
            type="text"
            placeholder="e.g. Dhaka"
            defaultValue={initialValues.district}
            maxLength={100}
            className="h-10"
          />
        </div>

        <div>
          <label
            htmlFor="batch-sort"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Sort by
          </label>

          <select
            id="batch-sort"
            name="sort"
            defaultValue={initialValues.sort}
            className={fieldClassName}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="batch-min-price"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Minimum price (৳/kg)
          </label>

          <Input
            id="batch-min-price"
            name="minPrice"
            type="number"
            min="0"
            step="any"
            placeholder="Minimum price"
            defaultValue={initialValues.minPrice}
            className="h-10"
          />
        </div>

        <div>
          <label
            htmlFor="batch-max-price"
            className="mb-2 block text-sm font-medium text-foreground"
          >
            Maximum price (৳/kg)
          </label>

          <Input
            id="batch-max-price"
            name="maxPrice"
            type="number"
            min="0"
            step="any"
            placeholder="Maximum price"
            defaultValue={initialValues.maxPrice}
            className="h-10"
          />
        </div>
      </div>

      {priceError && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {priceError}
        </p>
      )}

      {/* Actions */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg">
          <Search className="size-4" aria-hidden="true" />
          Apply filters
        </Button>

        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={handleReset}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Reset filters
        </Button>
      </div>
    </form>
  );
}