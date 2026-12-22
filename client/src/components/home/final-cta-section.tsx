import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FinalCtaSection() {
  return (
    <section className="bg-primary" aria-labelledby="final-cta-heading">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-brand-gold uppercase">Ready when you are</p>
            <h2
              id="final-cta-heading"
              className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl"
            >
              Start exploring fresh harvests on KrishiHaat
            </h2>
            <p className="mt-4 text-base leading-7 text-white/80">
              Browse upcoming produce from verified operators, or create an account to place your first pre-order.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/batches"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
                "h-11 bg-white px-6 text-primary hover:bg-white/90"
              )}
            >
              Explore Harvest
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/register"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 border-white/30 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
              )}
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
