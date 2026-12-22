import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const categories = [
  {
    name: "Fruit",
    description: "Seasonal fruits picked at the right time.",
    image: "https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=900&q=80",
    alt: "Fresh mixed fruits including berries and citrus",
  },
  {
    name: "Vegetable",
    description: "Everyday essentials grown for freshness.",
    image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=80",
    alt: "Fresh green and colorful vegetables",
  },
  {
    name: "Rice & Grain",
    description: "Staple grains from trusted local fields.",
    image: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=80",
    alt: "Rice grains in a bowl",
  },
  {
    name: "Fish",
    description: "Fresh catches prepared for local markets.",
    image: "https://images.unsplash.com/photo-1534043464124-3be32fe000c9?auto=format&fit=crop&w=900&q=80",
    alt: "Fresh fish displayed on ice",
  },
  {
    name: "Honey & Dairy",
    description: "Natural sweetness and dairy staples.",
    image: "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=900&q=80",
    alt: "Honey jar with honey dipper",
  },
  {
    name: "Spice",
    description: "Aromatic spices full of local flavor.",
    image: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=900&q=80",
    alt: "Colorful spices in bowls",
  },
];

export function CropCategories() {
  return (
    <section className="border-y border-border/70 bg-background" aria-labelledby="crop-categories-heading">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">Browse by category</p>
            <h2
              id="crop-categories-heading"
              className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
            >
              Find what&apos;s growing near you
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Explore harvests across the categories KrishiHaat supports today.
            </p>
          </div>
          <Link
            href="/batches"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Browse all harvests
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.name}
              href={`/batches?category=${encodeURIComponent(category.name)}`}
              className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                <Image
                  src={category.image}
                  alt={category.alt}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <p className="text-lg font-semibold tracking-tight text-white">{category.name}</p>
                  <p className="mt-1 text-sm text-white/85">{category.description}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
