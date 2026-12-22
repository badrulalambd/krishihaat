import { CalendarCheck, ShieldCheck, Wheat } from "lucide-react";

const highlights = [
  {
    title: "Fresh Upcoming Harvests",
    description:
      "Browse produce that is being grown and harvested soon, so you can plan ahead and get closer to the source.",
    icon: Wheat,
  },
  {
    title: "Verified Local Operators",
    description:
      "Listings are managed by operators who are reviewed before selling, helping you buy with confidence.",
    icon: ShieldCheck,
  },
  {
    title: "Transparent Pre-ordering",
    description:
      "See clear pricing, available quantity, and harvest details before you place a pre-order.",
    icon: CalendarCheck,
  },
];

export function MarketplaceHighlights() {
  return (
    <section className="bg-white" aria-labelledby="marketplace-highlights-heading">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">Why KrishiHaat</p>
          <h2
            id="marketplace-highlights-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
          >
            A better way to buy fresh produce
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            Built for trust and clarity — from the first look at a harvest to the moment it reaches you.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border/80 bg-background p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-6" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-xl font-semibold tracking-tight text-foreground">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
