import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { OperatorBatchForm } from "@/components/dashboard/operator-batch-form";

export const metadata = {
  title: "Edit Batch | KrishiHaat",
};

export default async function EditOperatorBatchPage({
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
      </div>

      {session.user.isVerified === true ? (
        <>
          <section className="rounded-2xl border border-brand-green/10 bg-white px-6 py-7 shadow-sm sm:px-8">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              Edit Batch
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500 sm:text-base">
              Update your open harvest batch before buyers place orders.
            </p>
          </section>

          <OperatorBatchForm batchId={id} />
        </>
      ) : (
        <section className="rounded-2xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm">
          <h1 className="text-xl font-bold text-stone-900">Verification required</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
            Your operator account must be verified before you can manage harvest batches.
          </p>
          <Link
            href="/operator/dashboard"
            className="mt-6 inline-flex items-center rounded-xl bg-brand-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-green-dark"
          >
            Back to Overview
          </Link>
        </section>
      )}
    </div>
  );
}
