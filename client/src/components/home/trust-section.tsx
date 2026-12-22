import { BadgeCheck, Eye, Route } from "lucide-react";

const trustPoints = [
  {
    title: "Verified operator accounts",
    description:
      "Operators are reviewed by an admin before they can sell on KrishiHaat, so listings come from known accounts.",
    icon: BadgeCheck,
  },
  {
    title: "Clear listing details",
    description:
      "Each harvest listing shows key details like location, harvest date, price per kg, and available quantity before you pre-order.",
    icon: Eye,
  },
  {
    title: "Simple order flow",
    description:
      "From pre-order to payment and delivery updates, the process is designed to be straightforward and easy to follow.",
    icon: Route,
  },
];

export function TrustSection() {
  return (
    <section className="border-y border-border/70 bg-white" aria-labelledby="trust-heading">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div className="max-w-xl">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">Built for trust</p>
            <h2 id="trust-heading" className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              A marketplace you can understand at a glance
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              KrishiHaat focuses on clear information and accountable sellers, so buyers know what they are ordering and
              who it comes from.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1.5 text-sm text-foreground">
              <span className="size-1.5 rounded-full bg-brand-gold" aria-hidden="true" />
              Transparent pre-orders, from listing to delivery.
            </div>
          </div>

          <div className="grid gap-4">
            {trustPoints.map((point) => {
              const Icon = point.icon;
              return (
                <div
                  key={point.title}
                  className="flex gap-4 rounded-2xl border border-border/80 bg-background p-5 shadow-sm"
                >
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">{point.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{point.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
