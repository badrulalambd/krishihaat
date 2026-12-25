import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { OperatorBatches } from "@/components/dashboard/operator-batches";

export const metadata = {
  title: "My Batches | KrishiHaat",
};

export default async function OperatorBatchesPage() {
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

  if (session.user.isVerified !== true) {
    return (
      <section className="rounded-xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <BadgeCheck className="size-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-stone-900">Verification required</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
          Your operator account is awaiting admin approval. Once KrishiHaat verifies your farm,
          you can manage harvest batches and fulfillment.
        </p>
        <Link
          href="/operator/dashboard"
          className="mt-6 inline-flex items-center rounded-lg bg-brand-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
        >
          Back to Overview
        </Link>
      </section>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-stone-200/80 bg-white px-6 py-12 text-center text-sm text-stone-500">
          Loading your batches...
        </div>
      }
    >
      <OperatorBatches />
    </Suspense>
  );
}
