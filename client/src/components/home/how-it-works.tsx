import { CreditCard, Search, ShoppingBasket } from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Explore upcoming harvests",
    description: "Browse real listings by category, location, and harvest details to find produce that fits your needs.",
    icon: Search,
  },
  {
    number: "02",
    title: "Choose quantity and pre-order",
    description: "Select the amount you need and place a pre-order directly from an available harvest batch.",
    icon: ShoppingBasket,
  },
  {
    number: "03",
    title: "Pay and track delivery",
    description: "Complete secure payment and follow your order as it moves from harvest to delivery.",
    icon: CreditCard,
  },
];

export function HowItWorksSection() {
  return (
    <section className="bg-background" aria-labelledby="how-it-works-heading">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">How it works</p>
          <h2 id="how-it-works-heading" className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Pre-order in three simple steps
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            KrishiHaat makes it easy to reserve fresh produce before harvest day.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.number} className="relative rounded-2xl border border-border/80 bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-6" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-semibold tracking-wide text-brand-gold">{step.number}</span>
                </div>
                <h3 className="mt-5 text-xl font-semibold tracking-tight text-foreground">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{step.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
