"use client";

import Link from "next/link";
import { useState } from "react";
import { Leaf, Menu, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { LogoutButton } from "@/app/dashboard/logout-button";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/batches", label: "Browse Harvest" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/ai-assistant", label: "AI Assistant", icon: Sparkles },
];

function getDashboardHref(role: string | undefined) {
  switch (role) {
    case "operator":
      return "/operator/dashboard";
    case "admin":
      return "/admin/dashboard";
    case "user":
      return "/dashboard";
    default:
      return null;
  }
}

export function PublicHeader() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { data: session, isPending } = authClient.useSession();

  const user = session?.user;
  const role: string | undefined = user?.role ?? undefined;
  const dashboardHref = getDashboardHref(role);

  const closeMobileMenu = () => setIsMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-md text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="KrishiHaat home"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Leaf className="size-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base font-semibold tracking-tight text-foreground">
              Krishi<span className="text-primary">Haat</span>
            </span>
            <span className="mt-1 text-[11px] font-medium tracking-wide text-muted-foreground">
              Fresh from the field
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                item.icon && "inline-flex items-center gap-1.5"
              )}
            >
              {item.icon ? <item.icon className="size-4" aria-hidden="true" /> : null}
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {!isPending ? (
            user ? (
              <>
                {dashboardHref ? (
                  <Link
                    href={dashboardHref}
                    className={cn(
                      buttonVariants({ variant: "default", size: "default" }),
                      "min-w-28"
                    )}
                  >
                    Dashboard
                  </Link>
                ) : null}
                <LogoutButton />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className={cn(
                    buttonVariants({ variant: "default", size: "default" }),
                    "min-w-28"
                  )}
                >
                  Get Started
                </Link>
              </>
            )
          ) : null}
        </div>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden"
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={isMenuOpen}
          aria-controls="public-mobile-nav"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div
        id="public-mobile-nav"
        className={cn(
          "border-t border-border/80 bg-white md:hidden",
          isMenuOpen ? "block" : "hidden"
        )}
      >
        <nav
          aria-label="Mobile primary"
          className="mx-auto flex w-full max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6"
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                item.icon && "inline-flex items-center gap-2"
              )}
              onClick={closeMobileMenu}
            >
              {item.icon ? <item.icon className="size-4" aria-hidden="true" /> : null}
              {item.label}
            </Link>
          ))}

          {!isPending ? (
            <div className="mt-3 flex flex-col gap-2 border-t border-border/70 pt-4">
              {user ? (
                <>
                  {dashboardHref ? (
                    <Link
                      href={dashboardHref}
                      className={cn(
                        buttonVariants({ variant: "default", size: "default" }),
                        "w-full justify-center"
                      )}
                      onClick={closeMobileMenu}
                    >
                      Dashboard
                    </Link>
                  ) : null}
                  <LogoutButton />
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "default" }),
                      "w-full justify-center"
                    )}
                    onClick={closeMobileMenu}
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className={cn(
                      buttonVariants({ variant: "default", size: "default" }),
                      "w-full justify-center"
                    )}
                    onClick={closeMobileMenu}
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}