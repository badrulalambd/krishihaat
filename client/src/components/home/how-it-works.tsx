
"use client";

import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  MapPin,
  PackageCheck,
  ShoppingBasket,
  Sprout,
} from "lucide-react";
import { motion } from "framer-motion";

const steps = [
  {
    number: "01",
    title: "Choose a Harvest",
    description:
      "Explore upcoming harvests and discover fresh produce from verified local farmers based on your needs.",
    icon: Sprout,
  },
  {
    number: "02",
    title: "Pre-order in kg",
    description:
      "Choose your preferred harvest batch, select the quantity you need in kilograms, and reserve it in advance.",
    icon: ShoppingBasket,
  },
  {
    number: "03",
    title: "Pay Securely",
    description:
      "Complete your pre-order with secure online payment and receive confirmation of your purchase.",
    icon: CreditCard,
  },
  {
    number: "04",
    title: "Get It Delivered After Harvest",
    description:
      "Once the produce is harvested, your order is prepared and delivered fresh to your selected location.",
    icon: PackageCheck,
  },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const cardVariants = {
  hidden: {
    opacity: 0,
    y: 30,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.55,
      ease: "easeOut" as const,
    },
  },
};

export function HowItWorksSection() {
  return (
    <section
      className="overflow-hidden bg-background"
      aria-labelledby="how-it-works-heading"
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        {/* Section heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="max-w-2xl"
        >
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">
            Get Started Today!
          </p>

          <h2
            id="how-it-works-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
          >
            How KrishiHaat Works
          </h2>

          <p className="mt-4 text-base leading-7 text-muted-foreground">
            Getting fresh produce from local farmers has never been easier.
            Follow four simple steps to reserve your harvest and get it
            delivered to your doorstep.
          </p>
        </motion.div>

        {/* Steps */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-4"
        >
          {steps.map((step) => {
            const Icon = step.icon;

            return (
              <motion.div
                key={step.number}
                variants={cardVariants}
                whileHover={{ y: -6 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="group relative flex h-full flex-col rounded-2xl border border-border/80 bg-white p-6 shadow-sm transition-shadow duration-300 hover:shadow-lg"
              >
                {/* Icon and number */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-white">
                    <Icon className="size-6" aria-hidden="true" />
                  </div>

                  <span className="text-sm font-semibold tracking-wide text-brand-gold">
                    {step.number}
                  </span>
                </div>

                {/* Step content */}
                <h3 className="mt-5 text-xl font-semibold tracking-tight text-foreground">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {step.description}
                </p>

                {/* Bottom accent */}
                <div className="mt-auto flex items-center gap-2 pt-6 text-xs font-semibold tracking-wide text-primary uppercase">
                  <span>Step {step.number}</span>
                  <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
