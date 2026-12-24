import Link from "next/link";
import { Leaf } from "lucide-react";

const CURRENT_YEAR = new Date().getFullYear();

const footerLinks = [
  { href: "/", label: "Home" },
  { href: "/batches", label: "Browse Harvest" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/login", label: "Login" },
  { href: "/register", label: "Register" },
];

export function PublicFooter() {

  return (
    <footer className="border-t border-border bg-[#FBFCF9]">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8 lg:py-12">
        <div className="max-w-md">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label="KrishiHaat home"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Leaf className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              Krishi<span className="text-primary">Haat</span>
            </span>
          </Link>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            A trusted agricultural marketplace connecting local producers, operators, and buyers with fresh harvests and
            transparent trade.
          </p>
          <p className="mt-4 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Built for fair, fresh, local commerce.</span>
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Explore</h2>
            <ul className="mt-4 space-y-3">
              {footerLinks.slice(0, 3).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Account</h2>
            <ul className="mt-4 space-y-3">
              {footerLinks.slice(3).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-xl border border-border/80 bg-white px-4 py-3">
              <p className="text-xs font-medium tracking-wide text-primary uppercase">Marketplace note</p>
              <p className="mt-1 text-sm text-muted-foreground">Fresh harvest listings, managed with care.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-border/80">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {CURRENT_YEAR} KrishiHaat. All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span className="inline-block size-1.5 rounded-full bg-brand-gold" aria-hidden="true" />
            Growing trust in every harvest.
          </p>
        </div>
      </div>
    </footer>
  );
}
