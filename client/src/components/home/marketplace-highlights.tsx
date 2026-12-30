
"use client";

import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarCheck,
  ShieldCheck,
  Wheat,
} from "lucide-react";

const highlights = [
  {
    number: "01",
    title: "Fresh Upcoming Harvests",
    description:
      "Browse produce that is being grown and harvested soon, so you can plan ahead and get closer to the source.",
    icon: Wheat,
  },
  {
    number: "02",
    title: "Verified Local Operators",
    description:
      "Listings are managed by operators who are reviewed before selling, helping you buy with confidence.",
    icon: ShieldCheck,
  },
  {
    number: "03",
    title: "Transparent Pre-ordering",
    description:
      "See clear pricing, available quantity, and harvest details before you place a pre-order.",
    icon: CalendarCheck,
  },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.16,
    },
  },
};

const cardVariants = {
  hidden: {
    opacity: 0,
    y: 35,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.65,
      ease: "easeOut" as const,
    },
  },
};

export function MarketplaceHighlights() {
  return (
    <section
      className="relative isolate overflow-hidden bg-white"
      aria-labelledby="marketplace-highlights-heading"
    >
      {/* Decorative background */}
      <div
        className="pointer-events-none absolute -left-32 top-20 -z-10 size-80 rounded-full bg-primary/5 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-32 bottom-0 -z-10 size-96 rounded-full bg-brand-gold/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        {/* Section heading */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="mx-auto max-w-2xl text-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mx-auto inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-4 py-2"
          >
            <Wheat className="size-4 text-primary" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wider text-primary uppercase">
              Why KrishiHaat
            </span>
          </motion.div>

          <h2
            id="marketplace-highlights-heading"
            className="mt-5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl"
          >
            A better way to buy{" "}
            <span className="text-primary">fresh produce</span>
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            Built for trust and clarity — from the first look at a harvest to
            the moment it reaches you.
          </p>
        </motion.div>

        {/* Highlight cards */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-12 grid gap-6 md:grid-cols-2 lg:mt-16 lg:grid-cols-3"
        >
          {highlights.map((item) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={item.number}
                variants={cardVariants}
                whileHover={{ y: -8 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border/70 bg-background p-7 shadow-sm transition-all duration-300 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 sm:p-8"
              >
                {/* Decorative corner */}
                <div
                  className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-primary/5 transition-transform duration-500 group-hover:scale-150"
                  aria-hidden="true"
                />

                {/* Card top */}
                <div className="relative flex items-start justify-between">
                  <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-all duration-300 group-hover:rotate-[-6deg] group-hover:bg-primary group-hover:text-white">
                    <Icon className="size-8 transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
                  </div>

                  <span className="text-sm font-bold tracking-widest text-brand-gold/80">
                    {item.number}
                  </span>
                </div>

                {/* Card content */}
                <div className="relative mt-8 flex-1">
                  <h3 className="text-xl font-bold tracking-tight text-foreground transition-colors duration-300 group-hover:text-primary sm:text-2xl">
                    {item.title}
                  </h3>

                  <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">
                    {item.description}
                  </p>
                </div>

                {/* Bottom accent */}
                <div className="relative mt-8 flex items-center justify-between border-t border-border/70 pt-5">
                  <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    The KrishiHaat promise
                  </span>

                  <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary transition-all duration-300 group-hover:translate-x-1 group-hover:bg-primary group-hover:text-white">
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
