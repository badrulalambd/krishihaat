
"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function HeroSection() {
  const shouldReduceMotion = useReducedMotion();

  const fadeUp = {
    hidden: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : 24,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.65,
        ease: [0.22, 1, 0.36, 1] as const,
      },
    },
  };

  const staggerContainer = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: shouldReduceMotion ? 0 : 0.12,
        delayChildren: shouldReduceMotion ? 0 : 0.1,
      },
    },
  };

  return (
    <section className="border-b border-border/70 bg-background">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-14 pb-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
        {/* Hero Content */}
        <motion.div
          className="max-w-2xl"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
        >
          <motion.p
            variants={fadeUp}
            className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-sm font-medium text-primary"
          >
            <motion.span
              className="size-1.5 rounded-full bg-brand-gold"
              aria-hidden="true"
              animate={
                shouldReduceMotion
                  ? {}
                  : {
                      scale: [1, 1.35, 1],
                      opacity: [1, 0.65, 1],
                    }
              }
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            The pre-order marketplace for fresh harvests
          </motion.p>

          <motion.h1
            variants={fadeUp}
            className="mt-6 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl"
          >
            Fresh harvests, straight from{" "}
            <span className="text-primary">trusted local producers</span>.
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg"
          >
            KrishiHaat connects you with verified operators and upcoming
            harvests across Bangladesh. Pre-order quality produce before it
            leaves the field — with clear pricing, real availability, and
            transparent delivery.
          </motion.p>

          <motion.div
            variants={fadeUp}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <Link
              href="/batches"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "h-11 px-6 text-sm sm:text-base"
              )}
            >
              Browse Harvests
              <motion.span
                className="inline-flex"
                animate={
                  shouldReduceMotion
                    ? {}
                    : { x: [0, 4, 0] }
                }
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <ArrowRight className="size-4" aria-hidden="true" />
              </motion.span>
            </Link>

            <Link
              href="/register"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 px-6 text-sm sm:text-base"
              )}
            >
              Sell Your Harvest
            </Link>
          </motion.div>

          <motion.div
            variants={fadeUp}
            className="mt-8 flex items-center gap-3 border-t border-border/70 pt-6"
          >
            <motion.div
              className="flex size-10 items-center justify-center rounded-full bg-secondary text-primary"
              whileHover={
                shouldReduceMotion
                  ? undefined
                  : { scale: 1.1, rotate: 8 }
              }
              transition={{ type: "spring", stiffness: 300 }}
            >
              <BadgeCheck className="size-5" aria-hidden="true" />
            </motion.div>

            <div>
              <p className="text-sm font-medium text-foreground">
                Verified operators
              </p>
              <p className="text-sm text-muted-foreground">
                Every listing comes from an operator reviewed before selling
                on KrishiHaat.
              </p>
            </div>
          </motion.div>
        </motion.div>

        {/* Hero Image */}
        <motion.div
          className="relative"
          initial={{
            opacity: 0,
            x: shouldReduceMotion ? 0 : 35,
            scale: shouldReduceMotion ? 1 : 0.96,
          }}
          animate={{
            opacity: 1,
            x: 0,
            scale: 1,
          }}
          transition={{
            duration: shouldReduceMotion ? 0 : 0.85,
            delay: shouldReduceMotion ? 0 : 0.2,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <motion.div
            className="relative overflow-hidden rounded-2xl border border-border/80 bg-muted shadow-sm"
            whileHover={
              shouldReduceMotion
                ? undefined
                : { y: -5, transition: { duration: 0.3 } }
            }
          >
            <div className="relative aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5]">
              <Image
                src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1200&q=80"
                alt="Fresh vegetables and produce displayed at a local market"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          </motion.div>

          {/* Floating Information Card */}
          <motion.div
            className="absolute -bottom-4 left-4 right-4 rounded-xl border border-border/80 bg-white/95 p-4 shadow-sm backdrop-blur sm:left-6 sm:right-auto sm:w-[280px]"
            initial={{
              opacity: 0,
              y: shouldReduceMotion ? 0 : 20,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.6,
              delay: shouldReduceMotion ? 0 : 0.7,
              ease: [0.22, 1, 0.36, 1],
            }}
            whileHover={
              shouldReduceMotion
                ? undefined
                : { y: -4, transition: { duration: 0.25 } }
            }
          >
            <p className="text-xs font-medium tracking-wide text-primary uppercase">
              From field to table
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Pre-order upcoming harvests and know what you&apos;re getting
              before delivery day.
            </p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
