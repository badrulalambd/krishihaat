
"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Leaf,
  Menu,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { LogoutButton } from "@/app/dashboard/logout-button";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/batches", label: "Browse Batches" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/about", label: "About" },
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

function getInitials(name: string | null | undefined) {
  if (!name?.trim()) return "U";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function ProfileDropdown({
  user,
  dashboardHref,
  onClose,
}: {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
  };
  dashboardHref: string | null;
  onClose?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const closeDropdown = () => {
    setIsOpen(false);
    onClose?.();
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="flex items-center gap-2 rounded-full border border-border bg-background p-1 pr-2 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label="Open profile menu"
        aria-expanded={isOpen}
      >
        {user.image ? (
          <img
            src={user.image}
            alt={user.name || "Profile"}
            className="size-9 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {getInitials(user.name)}
          </span>
        )}

        <ChevronDown
          className={cn(
            "size-4 text-muted-foreground transition-transform",
            isOpen && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {isOpen ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close profile menu"
            onClick={() => setIsOpen(false)}
          />

          <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-white shadow-lg">
            <div className="border-b border-border px-4 py-3">
              <p className="truncate text-sm font-semibold text-foreground">
                {user.name || "User"}
              </p>

              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {user.email}
              </p>

              {user.role ? (
                <span className="mt-2 inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold capitalize text-primary">
                  {user.role}
                </span>
              ) : null}
            </div>

            <div className="p-2">
              {dashboardHref ? (
                <Link
                  href={dashboardHref}
                  onClick={closeDropdown}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  Dashboard
                </Link>
              ) : null}

              <Link
                href={
                  user.role === "operator"
                    ? "/operator/dashboard/profile"
                    : user.role === "admin"
                      ? "/admin/dashboard/profile"
                      : "/dashboard/profile"
                }
                onClick={closeDropdown}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                Profile
              </Link>

              <div className="mt-1 border-t border-border pt-2">
                <LogoutButton />
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function PublicHeader() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { data: session, isPending } = authClient.useSession();
  const pathname = usePathname();

  const user = session?.user;
  const role: string | undefined = user?.role ?? undefined;
  const dashboardHref = getDashboardHref(role);

  const closeMobileMenu = () => setIsMenuOpen(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";

    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-white/95 backdrop-blur supports-backdrop-filter:bg-white/90">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo */}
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

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 md:flex"
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isActive(item.href)
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                item.icon && "inline-flex items-center gap-1.5"
              )}
            >
              {item.icon ? (
                <item.icon className="size-4" aria-hidden="true" />
              ) : null}
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Authentication */}
        <div className="hidden items-center gap-2 md:flex">
          {!isPending ? (
            user ? (
              <ProfileDropdown
                user={user}
                dashboardHref={dashboardHref}
              />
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
                  Register
                </Link>
              </>
            )
          ) : null}
        </div>

        {/* Mobile Profile and Hamburger */}
        <div className="flex items-center gap-2 md:hidden">
          {!isPending && user ? (
            <ProfileDropdown
              user={user}
              dashboardHref={dashboardHref}
              onClose={closeMobileMenu}
            />
          ) : null}

          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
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
      </div>

      {/* Mobile Navigation */}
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
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isActive(item.href)
                  ? "bg-primary/10 text-primary"
                  : "text-foreground hover:bg-secondary",
                item.icon && "inline-flex items-center gap-2"
              )}
              onClick={closeMobileMenu}
            >
              {item.icon ? (
                <item.icon className="size-4" aria-hidden="true" />
              ) : null}
              {item.label}
            </Link>
          ))}

          {/* Guest Login and Register */}
          {!isPending && !user ? (
            <div className="mt-3 flex flex-col gap-2 border-t border-border/70 pt-4">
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
                Register
              </Link>
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
