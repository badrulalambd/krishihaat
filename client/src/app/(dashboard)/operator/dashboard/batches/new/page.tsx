import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowLeft, BadgeCheck, PlusCircle } from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { OperatorBatchForm } from "@/components/dashboard/operator-batch-form";

export const metadata = {
  title: "Add a New Batch | KrishiHaat",
};

export default async function NewOperatorBatchPage() {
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

  const isVerified = session.user.isVerified === true;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/operator/dashboard/batches"
          className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition-colors hover:text-brand-green"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to My Batches
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-green/5 px-3 py-1.5 text-xs font-semibold text-brand-green">
          <PlusCircle className="size-3.5" aria-hidden="true" />
          New harvest listing
        </span>
      </div>

      {isVerified ? (
        <>
          <section className="relative overflow-hidden rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8">
            <div className="pointer-events-none absolute -right-12 -top-20 size-56 rounded-full bg-brand-green/[0.045] blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 right-36 size-40 rounded-full bg-brand-gold/10 blur-2xl" />
            <div className="relative">
              <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                Add a New Batch
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500 sm:text-base">
                List your upcoming harvest and make it available for buyers.
              </p>
            </div>
          </section>

          <OperatorBatchForm />
        </>
      ) : (
        <section className="rounded-2xl border border-amber-200 bg-white px-6 py-12 shadow-sm sm:px-8">
          <div className="mx-auto flex max-w-lg flex-col items-center text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <BadgeCheck className="size-8" aria-hidden="true" />
            </div>
            <h1 className="mt-6 text-2xl font-bold tracking-tight text-stone-900">
              Verification required
            </h1>
            <p className="mt-3 text-sm leading-6 text-stone-500">
              Your operator account is awaiting admin approval. Once KrishiHaat verifies
              your farm and operator details, you can publish harvest batches for buyers.
            </p>
            <Link
              href="/operator/dashboard"
              className="mt-7 inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
            >
              Back to Overview
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
