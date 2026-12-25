
import Link from "next/link";
import { AlertCircle, ShoppingBasket, ArrowLeft } from "lucide-react";

export default function PaymentCancelPage() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl items-center justify-center px-4 py-16">
      <div className="w-full rounded-2xl border border-border bg-white p-8 text-center shadow-sm sm:p-10">
        <AlertCircle className="mx-auto mb-5 size-14 text-amber-500" />

        <h1 className="text-2xl font-semibold text-brand-ink sm:text-3xl">
          Payment cancelled
        </h1>

        <p className="mt-4 leading-relaxed text-muted-foreground">
          You cancelled the Stripe Checkout process. Your harvest order
          has not been paid and remains pending until payment is completed
          or the payment session expires.
        </p>

        <div className="mt-6 rounded-xl bg-amber-50 p-4 text-left">
          <p className="text-sm leading-relaxed text-amber-900">
            <strong>Important:</strong> The reserved harvest quantity
            remains reserved for this order. Cancelling checkout does not
            automatically release the reserved stock.
          </p>
        </div>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/batches"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-green px-6 py-3 font-medium text-white transition-colors hover:bg-brand-green-dark"
          >
            <ShoppingBasket className="size-4" />
            Browse harvests
          </Link>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-6 py-3 font-medium text-brand-ink transition-colors hover:bg-muted"
          >
            <ArrowLeft className="size-4" />
            Back to home
          </Link>
        </div>

        <p className="mt-8 break-all text-xs text-muted-foreground">
          If you need help with your order, please contact our support team.
        </p>
      </div>
    </div>
  );
}
