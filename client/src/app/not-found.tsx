import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Leaf, SearchX, ShoppingBasket } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The page you were looking for could not be found on KrishiHaat.",
};

export default function NotFound() {
  return (
    <main className="relative flex min-h-svh flex-1 items-center justify-center overflow-hidden bg-brand-surface px-4 py-16 sm:px-6 sm:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl motion-safe:animate-pulse" />
        <div className="absolute bottom-0 left-[-6rem] h-56 w-56 rounded-full bg-brand-gold/15 blur-3xl" />
        <div className="absolute right-[-4rem] top-1/3 h-48 w-48 rounded-full bg-primary/8 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
      </div>

      <div className="relative mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-white/80 px-4 py-2 text-sm font-medium text-primary shadow-sm backdrop-blur-sm">
          <Leaf className="size-4" aria-hidden="true" />
          <span>KrishiHaat</span>
        </div>

        <div className="relative mb-8">
          <p
            aria-hidden="true"
            className="select-none text-[7.5rem] font-bold leading-none tracking-tight text-primary/10 sm:text-[10rem] lg:text-[12rem]"
          >
            404
          </p>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex size-20 items-center justify-center rounded-3xl border border-primary/15 bg-white text-primary shadow-lg shadow-primary/5 sm:size-24">
              <SearchX
                className="size-10 sm:size-12 motion-safe:animate-[bounce_2.4s_ease-in-out_infinite] motion-reduce:animate-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
          Page not found
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          This field looks empty
        </h1>
        <p className="mt-4 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">
          The page you&apos;re looking for may have been moved, removed, or never
          existed. Let&apos;s get you back to fresh harvests and trusted local trade.
        </p>

        <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "default", size: "lg" }),
              "h-11 w-full gap-2 px-6 sm:w-auto"
            )}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Home
          </Link>
          <Link
            href="/batches"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "h-11 w-full gap-2 border-primary/20 bg-white px-6 text-foreground hover:bg-primary/5 hover:text-primary sm:w-auto"
            )}
          >
            <ShoppingBasket className="size-4" aria-hidden="true" />
            Browse Harvests
          </Link>
        </div>

        <p className="mt-10 text-sm text-muted-foreground">
          Need help? Visit the{" "}
          <Link
            href="/how-it-works"
            className="font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
          >
            How It Works
          </Link>{" "}
          page.
        </p>
      </div>
    </main>
  );
}
