
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Leaf,
  ShieldCheck,
  Sprout,
  Truck,
  Users,
  Wheat,
} from "lucide-react";

const benefits = [
  {
    icon: Sprout,
    title: "Supporting Farmers",
    description:
      "We help farmer groups and agricultural operators connect directly with buyers and showcase their upcoming harvests.",
  },
  {
    icon: ShieldCheck,
    title: "Building Trust",
    description:
      "Our operator verification process helps create a more transparent and reliable marketplace for everyone.",
  },
  {
    icon: Users,
    title: "Connecting Communities",
    description:
      "We bring farmers, local businesses, retailers, and individual buyers together through one accessible platform.",
  },
  {
    icon: Truck,
    title: "Simplifying Pre-orders",
    description:
      "Buyers can discover upcoming harvests, reserve the quantities they need, and track their orders conveniently.",
  },
];

const steps = [
  {
    number: "01",
    title: "Operators publish harvests",
    description:
      "Verified agricultural operators list their upcoming harvests with crop details, prices, quantities, and expected harvest dates.",
  },
  {
    number: "02",
    title: "Buyers explore and pre-order",
    description:
      "Buyers browse available harvests, compare options, and reserve the quantities that suit their needs.",
  },
  {
    number: "03",
    title: "Harvests reach buyers",
    description:
      "Operators manage orders and coordinate fulfillment so buyers can receive their selected agricultural products.",
  },
];

const AboutPage = () => {
  return (
    <main className="overflow-hidden">
      {/* Hero Section */}
      <section className="relative bg-[#f7f8f4]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-20 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#176b45]/10 px-4 py-2 text-sm font-semibold text-[#176b45]">
              <Leaf size={16} />
              About KrishiHaat
            </span>

            <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-[#26372d] sm:text-5xl lg:text-[3.5rem]">
              Connecting Harvests with{" "}
              <span className="text-[#176b45]">Opportunities.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-gray-600 sm:text-lg">
              KrishiHaat is a digital agricultural marketplace that connects
              verified farmer groups and agricultural operators with buyers.
              We make it easier to discover upcoming harvests, place pre-orders,
              and build stronger connections across the agricultural supply
              chain.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/batches"
                className="inline-flex items-center gap-2 rounded-xl bg-[#176b45] px-6 py-3.5 font-semibold text-white transition hover:bg-[#125739]"
              >
                Explore Harvests
                <ArrowRight size={18} />
              </Link>

              <Link
                href="/how-it-works"
                className="inline-flex items-center gap-2 rounded-xl border border-[#176b45]/20 bg-white px-6 py-3.5 font-semibold text-[#176b45] transition hover:bg-[#176b45]/5"
              >
                How It Works
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -left-5 -top-5 h-28 w-28 rounded-full bg-[#f4b942]/30 blur-2xl" />
            <div className="absolute -bottom-5 -right-5 h-32 w-32 rounded-full bg-[#176b45]/20 blur-2xl" />

            <div className="relative overflow-hidden rounded-3xl">
              <img
                src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85"
                alt="Beautiful green agricultural farmland"
                className="h-[320px] w-full object-cover sm:h-[400px] lg:h-[460px]"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-[#102c1d]/60 via-transparent to-transparent" />

              <div className="absolute bottom-6 left-6 right-6 rounded-2xl border border-white/20 bg-white/95 p-5 shadow-lg backdrop-blur">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#176b45]/10 text-[#176b45]">
                    <Wheat size={25} />
                  </div>
                  <div>
                    <p className="font-bold text-[#26372d]">
                      From Farm to Opportunity
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      A better way to connect agriculture.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Story */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-sm font-bold uppercase tracking-[0.18em] text-[#176b45]">
            Our Story
          </span>

          <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#26372d] sm:text-4xl">
            Making Agricultural Trade More Accessible
          </h2>

          <p className="mt-6 text-base leading-8 text-gray-600">
            Agriculture plays an essential role in Bangladesh&apos;s economy and
            everyday life. Yet connecting upcoming harvests with the right
            buyers can be challenging. Limited market visibility, uncertainty
            around demand, and fragmented communication often make agricultural
            trade more complicated than it needs to be.
          </p>

          <p className="mt-4 text-base leading-8 text-gray-600">
            KrishiHaat aims to make that connection simpler. By bringing
            agricultural operators and buyers together in a digital
            marketplace, we help make harvest information more accessible and
            pre-ordering more convenient.
          </p>
        </div>
      </section>

      {/* Mission and Vision */}
      <section className="bg-[#f7f8f4]">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-20 lg:px-8">
          <div className="rounded-3xl bg-[#176b45] p-8 text-white sm:p-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15">
              <Sprout size={28} />
            </div>

            <h3 className="mt-7 text-2xl font-bold">Our Mission</h3>

            <p className="mt-4 leading-8 text-white/85">
              To empower agricultural operators and buyers with a transparent,
              accessible, and convenient digital platform that simplifies
              harvest discovery and pre-ordering.
            </p>
          </div>

          <div className="rounded-3xl border border-[#176b45]/10 bg-white p-8 sm:p-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f4b942]/20 text-[#176b45]">
              <Leaf size={28} />
            </div>

            <h3 className="mt-7 text-2xl font-bold text-[#26372d]">
              Our Vision
            </h3>

            <p className="mt-4 leading-8 text-gray-600">
              To contribute to a more connected agricultural ecosystem where
              harvest opportunities are easier to discover, agricultural trade
              is more transparent, and communities can grow together.
            </p>
          </div>
        </div>
      </section>

      {/* Why KrishiHaat */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-sm font-bold uppercase tracking-[0.18em] text-[#176b45]">
            Why KrishiHaat
          </span>

          <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#26372d] sm:text-4xl">
            Creating Value for Every Connection
          </h2>

          <p className="mt-4 leading-7 text-gray-600">
            We focus on making agricultural marketplace interactions simpler,
            more transparent, and more accessible.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((benefit) => {
            const Icon = benefit.icon;

            return (
              <div
                key={benefit.title}
                className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#176b45]/20 hover:shadow-lg"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#176b45]/10 text-[#176b45]">
                  <Icon size={24} />
                </div>

                <h3 className="mt-5 text-lg font-bold text-[#26372d]">
                  {benefit.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-gray-600">
                  {benefit.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How We Work */}
      <section className="bg-[#f7f8f4]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-bold uppercase tracking-[0.18em] text-[#176b45]">
              Our Approach
            </span>

            <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#26372d] sm:text-4xl">
              From Harvest Listing to Pre-order
            </h2>

            <p className="mt-4 leading-7 text-gray-600">
              We bring the essential steps of harvest pre-ordering together in
              one convenient marketplace.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.number}
                className="rounded-2xl border border-[#176b45]/10 bg-white p-7"
              >
                <span className="text-4xl font-extrabold text-[#f4b942]">
                  {step.number}
                </span>

                <h3 className="mt-5 text-xl font-bold text-[#26372d]">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-gray-600">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our Commitment */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="flex flex-col items-start gap-6 rounded-3xl border border-[#176b45]/10 bg-white p-8 sm:p-10 md:flex-row md:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#176b45]/10 text-[#176b45]">
            <CheckCircle2 size={32} />
          </div>

          <div>
            <h2 className="text-2xl font-bold text-[#26372d]">
              Our Commitment
            </h2>

            <p className="mt-3 max-w-3xl leading-8 text-gray-600">
              We are committed to building a dependable marketplace through
              verified operators, clear harvest information, convenient
              ordering, and responsible platform management. Our goal is to
              create meaningful connections that benefit both agricultural
              producers and buyers.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-16 sm:px-6 md:pb-20 lg:px-8">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-[#176b45] px-6 py-14 text-center sm:px-12 sm:py-16">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Be Part of a More Connected Agricultural Future
          </h2>

          <p className="mx-auto mt-5 max-w-2xl leading-7 text-white/80">
            Whether you are looking for fresh upcoming harvests or want to
            showcase your agricultural products, KrishiHaat is here to help
            you connect.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/batches"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-[#176b45] transition hover:bg-[#f4b942]"
            >
              Explore Harvests
              <ArrowRight size={18} />
            </Link>

            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
            >
              Join KrishiHaat
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};

export default AboutPage;
