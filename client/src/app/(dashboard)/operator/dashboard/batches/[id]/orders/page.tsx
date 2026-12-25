import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { OperatorBatchOrders } from "@/components/dashboard/operator-batch-orders";

export const metadata = {
  title: "Batch Orders | KrishiHaat",
};

export default async function OperatorBatchOrdersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  const { id } = await params;

  if (session.user.isVerified !== true) {
    return (
      <div className="space-y-5">
        <Link
          href="/operator/dashboard/batches"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-green hover:text-brand-green-dark"
        >
          Back to My Batches
        </Link>
        <section className="rounded-xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm">
          <BadgeCheck className="mx-auto size-7 text-amber-600" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-bold text-stone-900">Verification required</h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-500">
            Your operator account is awaiting admin approval before you can view batch orders.
          </p>
        </section>
      </div>
    );
  }

  return <OperatorBatchOrders batchId={id} />;
}
