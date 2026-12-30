
"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Quote,
  ShieldCheck,
  Sprout,
  Star,
} from "lucide-react";

const testimonials = [
  {
    name: "Rahim Uddin",
    role: "Local Produce Buyer",
    location: "Bogura, Bangladesh",
    initials: "RU",
    review:
      "KrishiHaat makes it much easier to find fresh produce directly from local farmers. I can check harvest details and prices before placing my order. A really helpful platform!",
  },
  {
    name: "Nusrat Jahan",
    role: "Regular Customer",
    location: "Dhaka, Bangladesh",
    initials: "NJ",
    review:
      "I love the pre-ordering concept. Knowing what is available and when it will be harvested helps me plan my purchases. The whole process feels simple and convenient.",
  },
  {
    name: "Abdul Karim",
    role: "Agricultural Operator",
    location: "Rajshahi, Bangladesh",
    initials: "AK",
    review:
      "KrishiHaat offers a promising way to connect farmers with buyers. It gives operators an opportunity to showcase upcoming harvests and reach more customers.",
  },
  {
    name: "Farzana Akter",
    role: "Produce Buyer",
    location: "Chattogram, Bangladesh",
    initials: "FA",
    review:
      "Having harvest dates, quantities, and prices available in one place makes shopping easier. I appreciate the idea of ordering directly from local agricultural producers.",
  },
  {
    name: "Mahmud Hasan",
    role: "Local Farmer",
    location: "Rangpur, Bangladesh",
    initials: "MH",
    review:
      "A marketplace like KrishiHaat can help farmers reach buyers before harvest. It is a great concept for making agricultural trading more organized and accessible.",
  },
  {
    name: "Samira Islam",
    role: "Online Shopper",
    location: "Sylhet, Bangladesh",
    initials: "SI",
    review:
      "The platform has a straightforward ordering experience. I like being able to explore upcoming harvests and understand the product details before making a purchase.",
  },
];

const slideVariants = {
  initial: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? 45 : -45,
  }),
  animate: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.4,
      ease: "easeOut" as const,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? -45 : 45,
    transition: {
      duration: 0.25,
      ease: "easeIn" as const,
    },
  }),
};

export function TrustSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const activeTestimonial = testimonials[activeIndex];

  const goToSlide = (index: number) => {
    setDirection(index > activeIndex ? 1 : -1);
    setActiveIndex(index);
  };

  const goToPrevious = () => {
    setDirection(-1);
    setActiveIndex((current) =>
      current === 0 ? testimonials.length - 1 : current - 1
    );
  };

  const goToNext = () => {
    setDirection(1);
    setActiveIndex((current) =>
      current === testimonials.length - 1 ? 0 : current + 1
    );
  };

  return (
    <section
      className="relative isolate overflow-hidden border-y border-border/70 bg-white"
      aria-labelledby="trust-heading"
    >
      {/* Decorative background */}
      <div
        className="pointer-events-none absolute -left-32 top-10 -z-10 size-80 rounded-full bg-primary/5 blur-3xl"
        aria-hidden="true"
      />

      <div
        className="pointer-events-none absolute -right-32 bottom-0 -z-10 size-96 rounded-full bg-brand-gold/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-16">
          {/* Left: Section introduction */}
          <motion.div
            initial={{ opacity: 0, x: -25 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="max-w-xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-4 py-2">
              <Sprout className="size-4 text-primary" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wider text-primary uppercase">
                Customer Experiences
              </span>
            </div>

            <h2
              id="trust-heading"
              className="mt-5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl"
            >
              What people say about{" "}
              <span className="text-primary">KrishiHaat</span>
            </h2>

            <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">
              We&apos;re building a better connection between local farmers and
              buyers. Discover the experiences and perspectives behind
              the KrishiHaat idea.
            </p>

            {/* Highlight */}
            <div className="mt-8 rounded-2xl border border-primary/15 bg-primary/5 p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                  <Sprout className="size-6" aria-hidden="true" />
                </div>

                <div>
                  <h3 className="font-semibold text-foreground">
                    Connecting farms to your doorstep
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Discover upcoming harvests, pre-order with confidence,
                    and support local agricultural communities.
                  </p>
                </div>
              </div>
            </div>

            {/* Trust indicators */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="size-5 text-primary"
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-foreground">
                  Verified Operators
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Sprout
                  className="size-5 text-primary"
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-foreground">
                  Fresh Harvests
                </span>
              </div>
            </div>
          </motion.div>

          {/* Right: Testimonial slider */}
          <div className="min-w-0">
            <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-background p-6 shadow-sm sm:p-9 lg:p-10">
              {/* Decorative quote */}
              <Quote
                className="absolute right-7 top-7 size-16 text-primary/10 sm:right-10 sm:top-10 sm:size-20"
                aria-hidden="true"
              />

              {/* Slider content */}
              <div
                className="relative min-h-[340px] sm:min-h-[310px]"
                aria-live="polite"
                aria-atomic="true"
              >
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={activeIndex}
                    custom={direction}
                    variants={slideVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="flex h-full flex-col"
                  >
                    {/* Stars */}
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, index) => (
                        <Star
                          key={index}
                          className="size-5 fill-brand-gold text-brand-gold"
                          aria-hidden="true"
                        />
                      ))}
                      <span className="ml-2 text-sm font-medium text-muted-foreground">
                        5.0
                      </span>
                    </div>

                    {/* Review */}
                    <blockquote className="mt-7 flex-1">
                      <p className="text-lg leading-8 font-medium text-foreground sm:text-xl sm:leading-9">
                        &ldquo;{activeTestimonial.review}&rdquo;
                      </p>
                    </blockquote>

                    {/* Customer details */}
                    <div className="mt-8 flex items-center gap-4 border-t border-border/70 pt-6">
                      <div className="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-primary/15 bg-primary/10 text-base font-bold text-primary">
                        {activeTestimonial.initials}
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-foreground">
                          {activeTestimonial.name}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {activeTestimonial.role}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {activeTestimonial.location}
                        </p>
                      </div>

                      <div className="ml-auto hidden shrink-0 items-center gap-1 rounded-full bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary sm:inline-flex">
                        <ShieldCheck className="size-3.5" />
                        Customer story
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Slider controls */}
              <div className="mt-8 flex items-center justify-between border-t border-border/70 pt-6">
                {/* Pagination dots */}
                <div className="flex items-center gap-2">
                  {testimonials.map((testimonial, index) => (
                    <button
                      key={testimonial.name}
                      type="button"
                      onClick={() => goToSlide(index)}
                      aria-label={`Go to testimonial ${index + 1}`}
                      aria-current={activeIndex === index ? "true" : undefined}
                      className={`h-2.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                        activeIndex === index
                          ? "w-8 bg-primary"
                          : "w-2.5 bg-border hover:bg-primary/40"
                      }`}
                    />
                  ))}
                </div>

                {/* Previous / Next */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={goToPrevious}
                    aria-label="Previous testimonial"
                    className="flex size-10 items-center justify-center rounded-full border border-border bg-white text-foreground transition-all duration-200 hover:border-primary hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={goToNext}
                    aria-label="Next testimonial"
                    className="flex size-10 items-center justify-center rounded-full bg-primary text-white transition-all duration-200 hover:bg-primary/90 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Slide counter */}
            <div className="mt-4 flex items-center justify-between px-1">
              <p className="text-xs font-medium text-muted-foreground">
                Customer experiences
              </p>

              <p className="text-xs font-semibold tabular-nums text-foreground">
                {String(activeIndex + 1).padStart(2, "0")}{" "}
                <span className="font-normal text-muted-foreground">
                  / {String(testimonials.length).padStart(2, "0")}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
