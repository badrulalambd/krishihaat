
"use client";

import { useState } from "react";
import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  Leaf,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Sprout,
  ShoppingBag,
  CreditCard,
  UserRound,
  PlusCircle,
  Users,
  ReceiptText,
  Layers3,
} from "lucide-react";
import { LogoutButton } from "@/app/dashboard/logout-button";

type DashboardShellProps = {
  children: ReactNode;
  user: {
    name: string;
    email: string;
    role: string;
  };
};

type NavigationItem = {
  label: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
};

type SidebarContentProps = {
  user: DashboardShellProps["user"];
  navigation: NavigationItem[];
  pathname: string;
  onNavigate: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
};

function getDashboardHref(role: string) {
  switch (role) {
    case "operator":
      return "/operator/dashboard";
    case "admin":
      return "/admin/dashboard";
    default:
      return "/dashboard";
  }
}

function getRoleLabel(role: string) {
  switch (role) {
    case "operator":
      return "Operator";
    case "admin":
      return "Administrator";
    default:
      return "Buyer";
  }
}

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U"
  );
}

function getNavigation(role: string): NavigationItem[] {
  const dashboardHref = getDashboardHref(role);

  const overview: NavigationItem = {
    label: "Overview",
    href: dashboardHref,
    icon: LayoutDashboard,
  };

  if (role === "operator") {
    return [
      overview,
      {
        label: "Add a Batch",
        href: "/operator/dashboard/batches/new",
        icon: PlusCircle,
      },
      {
        label: "My Batches",
        href: "/operator/dashboard/batches",
        icon: Layers3,
      },
      {
        label: "Profile",
        href: "/operator/dashboard/profile",
        icon: UserRound,
      },
      {
        label: "Marketplace",
        href: "/batches",
        icon: Store,
      },
    ];
  }

  if (role === "admin") {
    return [
      overview,
      {
        label: "Manage Crops",
        href: "/admin/dashboard/crops",
        icon: Leaf,
      },
      {
        label: "Manage Users",
        href: "/admin/dashboard/users",
        icon: Users,
      },
      {
        label: "All Batches",
        href: "/admin/dashboard/batches",
        icon: Layers3,
      },
      {
        label: "Transactions",
        href: "/admin/dashboard/transactions",
        icon: ReceiptText,
      },
      {
        label: "Profile",
        href: "/admin/dashboard/profile",
        icon: UserRound,
      },
    ];
  }

  return [
    overview,
    {
      label: "My Orders",
      href: "/dashboard/orders",
      icon: ShoppingBag,
    },
    {
      label: "Payment History",
      href: "/dashboard/payments",
      icon: CreditCard,
    },
    {
      label: "Profile",
      href: "/dashboard/profile",
      icon: UserRound,
    },
    {
      label: "Marketplace",
      href: "/batches",
      icon: Store,
    },
  ];
}

function SidebarContent({
  user,
  navigation,
  pathname,
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col bg-white">
      {/* Brand */}
      <div
        className={`flex h-[76px] shrink-0 items-center border-b border-stone-100 ${
          collapsed ? "justify-center px-2" : "gap-3 px-6"
        }`}
      >
        <Link
          href="/"
          className={`flex items-center gap-3 ${collapsed ? "justify-center" : "min-w-0 flex-1"}`}
          onClick={onNavigate}
          title={collapsed ? "KrishiHaat" : undefined}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-green text-white shadow-sm">
            <Leaf className="size-5" aria-hidden="true" />
          </span>

          {!collapsed && (
            <span className="min-w-0">
              <span className="block text-lg font-bold tracking-tight text-stone-900">
                KrishiHaat
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-stone-400">
                Harvest marketplace
              </span>
            </span>
          )}
        </Link>

        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {collapsed && onToggleCollapse && (
        <div className="border-b border-stone-100 px-2 py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mx-auto flex h-9 w-full items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Navigation */}
      <div className={`flex-1 py-7 ${collapsed ? "px-2" : "px-4"}`}>
        {!collapsed && (
          <p className="mb-4 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-stone-400">
            Workspace
          </p>
        )}

        <nav aria-label="Dashboard navigation" className="space-y-1.5">
          {navigation.map((item) => {
            const isRootDashboardHref =
              item.href === "/dashboard" ||
              item.href === "/operator/dashboard" ||
              item.href === "/admin/dashboard";
            const isActive = isRootDashboardHref
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                aria-label={collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                className={`group flex items-center rounded-xl py-3 text-sm font-medium transition-all duration-200 ${
                  collapsed ? "justify-center px-2" : "justify-between px-3.5"
                } ${
                  isActive
                    ? "bg-brand-green text-white shadow-sm shadow-brand-green/15"
                    : "text-stone-600 hover:bg-brand-green/5 hover:text-brand-green"
                }`}
              >
                <span className={`flex items-center ${collapsed ? "justify-center" : "gap-3"}`}>
                  <Icon
                    className={`size-[18px] shrink-0 ${
                      isActive
                        ? "text-white"
                        : "text-stone-400 group-hover:text-brand-green"
                    }`}
                    aria-hidden="true"
                  />
                  {!collapsed && item.label}
                </span>

                {!collapsed && isActive && (
                  <ChevronRight
                    className="size-4 text-white/80"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Marketplace shortcut */}
        {user.role !== "admin" && (
          collapsed ? (
            <div className="mt-9 flex justify-center">
              <Link
                href="/batches"
                onClick={onNavigate}
                aria-label="Explore marketplace"
                title="Explore marketplace"
                className="flex size-10 items-center justify-center rounded-xl border border-brand-green/10 bg-brand-green/[0.04] text-brand-green transition-colors hover:bg-brand-green/10"
              >
                <Sprout className="size-5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="mt-9 rounded-2xl border border-brand-green/10 bg-brand-green/[0.04] p-4">
              <div className="flex size-9 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
                <Sprout className="size-5" aria-hidden="true" />
              </div>

              <p className="mt-3 text-sm font-semibold text-stone-800">
                Fresh harvest awaits
              </p>

              <p className="mt-1 text-xs leading-5 text-stone-500">
                Explore available harvest batches from verified farmers.
              </p>

              <Link
                href="/batches"
                onClick={onNavigate}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-brand-green hover:text-brand-green-dark"
              >
                Explore marketplace
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          )
        )}
      </div>

      {/* User information */}
      <div className={`border-t border-stone-100 ${collapsed ? "p-2" : "p-4"}`}>
        <div
          className={`flex items-center rounded-xl bg-stone-50 ${
            collapsed ? "justify-center p-2" : "gap-3 p-3"
          }`}
          title={collapsed ? `${user.name} (${getRoleLabel(user.role)})` : undefined}
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-green/10 text-sm font-bold text-brand-green">
            {getInitials(user.name)}
          </div>

          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-stone-800">
                {user.name}
              </p>
              <p className="mt-0.5 text-xs text-stone-500">
                {getRoleLabel(user.role)}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function DashboardShell({
  children,
  user,
}: DashboardShellProps) {
  const pathname = usePathname();

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] =
    useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const navigation = getNavigation(user.role);

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f7f8f4] md:flex">
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-stone-200/80 bg-white transition-[width] duration-200 md:block ${
          isCollapsed ? "w-20" : "w-[260px]"
        }`}
      >
        <SidebarContent
          user={user}
          navigation={navigation}
          pathname={pathname}
          onNavigate={closeMobileSidebar}
          collapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((v) => !v)}
        />
      </aside>

      {/* Mobile sidebar */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-stone-950/40 backdrop-blur-[2px]"
            onClick={closeMobileSidebar}
          />

          <aside className="relative h-full w-[280px] max-w-[85vw] border-r border-stone-200 bg-white shadow-2xl">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={closeMobileSidebar}
              className="absolute right-3 top-5 z-10 rounded-lg p-2 text-stone-500 transition-colors hover:bg-stone-100"
            >
              <X className="size-5" />
            </button>

            <SidebarContent
              user={user}
              navigation={navigation}
              pathname={pathname}
              onNavigate={closeMobileSidebar}
            />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className={`min-w-0 flex-1 transition-[margin-left] duration-200 ${isCollapsed ? "md:ml-20" : "md:ml-[260px]"}`}>
        {/* Top header */}
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between gap-4 border-b border-stone-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={isMobileSidebarOpen}
              onClick={() => setIsMobileSidebarOpen(true)}
              className="rounded-xl p-2 text-stone-600 transition-colors hover:bg-stone-100 md:hidden"
            >
              <Menu className="size-5" />
            </button>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-stone-900 sm:text-base">
                {getRoleLabel(user.role)} Dashboard
              </p>

              <p className="mt-0.5 hidden truncate text-xs text-stone-500 sm:block">
                Welcome back, {user.name}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden rounded-full border border-brand-green/10 bg-brand-green/[0.05] px-3 py-1.5 text-xs font-semibold text-brand-green sm:inline-flex">
              {getRoleLabel(user.role)} Account
            </span>

            <LogoutButton />
          </div>
        </header>

        {/* Page content */}
        <main className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9 xl:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
