
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Leaf,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Truck,
} from "lucide-react";

const buyerSteps = [
  {
    number: "01",
    icon: Search,
    title: "Explore upcoming harvests",
    description:
      "Browse real harvest listings by crop category, location, price, and harvest date. Find fresh produce that matches your needs.",
    details: [
      "Explore available fruits, vegetables, grains, and more.",
      "Filter harvests by district and crop category.",
      "Check prices, quantities, and harvest information.",
    ],
  },
  {
    number: "02",
    icon: ShoppingBasket,
    title: "Choose quantity and pre-order",
    description:
      "Once you find a suitable harvest batch, select the quantity you need and place your pre-order directly through KrishiHaat.",
    details: [
      "Review the minimum order quantity.",
      "Enter your preferred quantity and delivery details.",
      "Review your order total before proceeding.",
    ],
  },
  {
    number: "03",
    icon: CreditCard,
    title: "Pay and track delivery",
    description:
      "Complete your payment securely and follow your order as it moves from harvest to delivery.",
    details: [
      "Complete payment through the available checkout process.",
      "Monitor your order status from your dashboard.",
      "Stay informed as the operator processes your order.",
    ],
  },
];

const operatorSteps = [
  {
    number: "01",
    icon: ClipboardList,
    title: "Register as an operator",
    description:
      "Create an operator account and provide your farm or agricultural business information for verification.",
  },
  {
    number: "02",
    icon: Sprout,
    title: "Publish your upcoming harvest",
    description:
      "After verification, create harvest batches with crop details, available quantities, pricing, and expected harvest dates.",
  },
  {
    number: "03",
    icon: PackageCheck,
    title: "Manage orders and fulfill",
    description:
      "Monitor incoming orders, manage your harvest batches, and update order statuses as you prepare and dispatch produce.",
  },
];

const highlights = [
  {
    icon: ShieldCheck,
    title: "Verified operators",
    description:
      "Operator verification helps build a more trustworthy agricultural marketplace.",
  },
  {
    icon: Leaf,
    title: "Real harvest information",
    description:
      "Explore actual harvest listings with crop, price, location, and availability details.",
  },
  {
    icon: Truck,
    title: "Order visibility",
    description:
      "Buyers and operators can follow order progress through their respective dashboards.",
  },
];

const HowItWorksPage = () => {
  return (
    <main className="overflow-hidden">
      {/* Hero Section */}
      <section className="bg-[#f7f8f4]">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 md:py-20 lg:px-8 lg:py-24">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#176b45]/10 px-4 py-2 text-sm font-semibold text-[#176b45]">
            <Leaf size={16} />
            How KrishiHaat Works
          </span>

          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-[#26372d] sm:text-5xl lg:text-6xl">
            Pre-order in{" "}
            <span className="text-[#176b45]">three simple steps.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-gray-600 sm:text-lg">
            KrishiHaat makes it easy to reserve fresh produce before harvest
            day. Discover upcoming harvests, place your pre-orders, and follow
            your orders through one convenient platform.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/batches"
              className="inline-flex items-center gap-2 rounded-xl bg-[#176b45] px-6 py-3.5 font-semibold text-white transition hover:bg-[#125739]"
            >
              Explore Harvests
              <ArrowRight size={18} />
            </Link>

            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-[#176b45]/20 bg-white px-6 py-3.5 font-semibold text-[#176b45] transition hover:bg-[#176b45]/5"
            >
              Get Started
            </Link>
          </div>
        </div>
      </section>

      {/* Buyer Journey */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-sm font-bold uppercase tracking-[0.18em] text-[#176b45]">
            For Buyers
          </span>

          <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#26372d] sm:text-4xl">
            Pre-order your produce with confidence
          </h2>

          <p className="mt-4 leading-7 text-gray-600">
            From discovering upcoming harvests to tracking your orders, buying
            through KrishiHaat is straightforward.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {buyerSteps.map((step) => {
            const Icon = step.icon;

            return (
              <article
                key={step.number}
                className="group rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#176b45]/20 hover:shadow-lg sm:p-7"
              >
                <div className="flex items-center justify-between">
                  <span className="text-4xl font-extrabold text-[#f4b942]">
                    {step.number}
                  </span>

                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#176b45]/10 text-[#176b45] transition group-hover:bg-[#176b45] group-hover:text-white">
                    <Icon size={23} />
                  </div>
                </div>

                <h3 className="mt-6 text-xl font-bold text-[#26372d]">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-gray-600">
                  {step.description}
                </p>

                <ul className="mt-6 space-y-3 border-t border-gray-100 pt-5">
                  {step.details.map((detail) => (
                    <li
                      key={detail}
                      className="flex items-start gap-2.5 text-sm leading-6 text-gray-600"
                    >
                      <CheckCircle2
                        size={17}
                        className="mt-1 shrink-0 text-[#176b45]"
                      />
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      {/* Operator Journey */}
      <section className="bg-[#f7f8f4]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-bold uppercase tracking-[0.18em] text-[#176b45]">
              For Operators
            </span>

            <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#26372d] sm:text-4xl">
              Bring your upcoming harvest to more buyers
            </h2>

            <p className="mt-4 leading-7 text-gray-600">
              KrishiHaat gives verified agricultural operators a convenient way
              to showcase upcoming harvests and manage pre-orders.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {operatorSteps.map((step) => {
              const Icon = step.icon;

              return (
                <article
                  key={step.number}
                  className="rounded-2xl border border-[#176b45]/10 bg-white p-7 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-4xl font-extrabold text-[#f4b942]">
                      {step.number}
                    </span>

                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#176b45]/10 text-[#176b45]">
                      <Icon size={23} />
                    </div>
                  </div>

                  <h3 className="mt-6 text-xl font-bold text-[#26372d]">
                    {step.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-gray-600">
                    {step.description}
                  </p>
                </article>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-[#176b45] px-6 py-3.5 font-semibold text-white transition hover:bg-[#125739]"
            >
              Join as an Operator
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* Platform Benefits */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-sm font-bold uppercase tracking-[0.18em] text-[#176b45]">
            The KrishiHaat Experience
          </span>

          <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#26372d] sm:text-4xl">
            Designed to make agricultural trade simpler
          </h2>

          <p className="mt-4 leading-7 text-gray-600">
            We bring useful marketplace features together to make every step
            more convenient for buyers and operators.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {highlights.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-2xl border border-gray-100 p-7 transition hover:border-[#176b45]/20 hover:shadow-md"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#176b45]/10 text-[#176b45]">
                  <Icon size={24} />
                </div>

                <h3 className="mt-5 text-lg font-bold text-[#26372d]">
                  {item.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-gray-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 pb-16 sm:px-6 md:pb-20 lg:px-8">
        <div className="mx-auto max-w-6xl rounded-3xl bg-[#176b45] px-6 py-14 text-center sm:px-12 sm:py-16">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to get started?
          </h2>

          <p className="mx-auto mt-5 max-w-2xl leading-7 text-white/80">
            Explore upcoming harvests, discover available produce, and
            experience a more convenient way to connect with agriculture.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/batches"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-[#176b45] transition hover:bg-[#f4b942]"
            >
              Browse Harvests
              <ArrowRight size={18} />
            </Link>

            <Link
              href="/ai-assistant"
              className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
            >
              Ask AI Assistant
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};

export default HowItWorksPage;
