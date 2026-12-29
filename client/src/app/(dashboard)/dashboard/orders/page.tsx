import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Package } from "lucide-react";
import { auth } from "@/lib/auth";
import { BuyerOrders } from "@/components/dashboard/buyer-orders";

export const instant = false;

export const metadata = {
  title: "My Orders | KrishiHaat",
};

export default async function BuyerOrdersPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role: string = session.user.role ?? "user";

  if (role === "operator") {
    redirect("/operator/dashboard");
  }

  if (role === "admin") {
    redirect("/admin/dashboard");
  }

  if (role !== "user") {
    redirect("/");
  }

  return (
    <div className="w-full space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8">
        <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-brand-green/[0.045] blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 right-36 size-40 rounded-full bg-brand-gold/10 blur-2xl" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-green/5 px-3 py-1.5 text-xs font-semibold text-brand-green">
              <Package className="size-3.5" aria-hidden="true" />
              Order tracking
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              My Orders
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500 sm:text-base">
              Track your harvest pre-orders, delivery progress, and payment status in one place.
            </p>
          </div>
        </div>
      </section>

      <BuyerOrders />
    </div>
  );
}
