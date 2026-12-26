import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { auth } from "@/lib/auth";
import { OperatorOverview } from "@/components/dashboard/operator-overview";

export const instant = false;

export const metadata = {
  title: "Operator Dashboard | KrishiHaat",
};

export default async function OperatorDashboardPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role: string = session.user.role ?? "user";

  if (role === "user") {
    redirect("/dashboard");
  }

  if (role === "admin") {
    redirect("/admin/dashboard");
  }

  if (role !== "operator") {
    redirect("/");
  }

  const { user } = session;

  return (
    <div className="w-full space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full bg-brand-green/[0.045] blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 right-40 size-48 rounded-full bg-brand-gold/10 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-green/5 px-3 py-1.5 text-xs font-semibold text-brand-green">
              <BarChart3 className="size-3.5" aria-hidden="true" />
              Operator workspace
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              Welcome back, {user.name}!
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500 sm:text-base">
              Track your harvest batches, inventory, and verified sales performance in one place.
            </p>
          </div>

          <div className="hidden shrink-0 sm:flex sm:size-16 sm:items-center sm:justify-center sm:rounded-2xl sm:bg-brand-green/5">
            <BarChart3 className="size-8 text-brand-green" aria-hidden="true" />
          </div>
        </div>
      </section>

      <OperatorOverview />
    </div>
  );
}
