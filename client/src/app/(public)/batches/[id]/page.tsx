
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Leaf,
  MapPin,
  Package,
  ShoppingBasket,
  Truck,
} from "lucide-react";

type BatchDetails = {
  _id: string;
  title: string;
  cropName: string;
  category: string;
  description?: string;
  image?: string;
  district: string;
  harvestDate: string;
  totalKg: number;
  availableKg: number;
  reservedKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: string;
  operatorName: string;
  operatorEmail: string;
  farmName?: string;
  createdAt?: string;
  updatedAt?: string;
};

type BatchApiResponse = {
  success: boolean;
  message: string;
  data: BatchDetails;
};

type BatchFetchResult =
  | { status: "success"; batch: BatchDetails }
  | { status: "error" };

async function getBatchById(id: string): Promise<BatchFetchResult> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
  ).replace(/\/+$/, "");

  try {
    const response = await fetch(
      `${baseUrl}/api/batches/${encodeURIComponent(id)}`,
      { cache: "no-store" }
    );

    if (response.status === 404 || response.status === 400) {
      notFound();
    }

    if (!response.ok) {
      return { status: "error" };
    }

    const payload = (await response.json()) as BatchApiResponse;

    if (
      payload?.success !== true ||
      !payload.data ||
      payload.data._id !== id
    ) {
      return { status: "error" };
    }

    return { status: "success", batch: payload.data };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof error.digest === "string" &&
      error.digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")
    ) {
      throw error;
    }

    return { status: "error" };
  }
}

function formatDate(date: string) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
}

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 2,
  }).format(price);
}

function DetailItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-surface text-brand-green">
        <Icon className="size-5" aria-hidden="true" />
      </div>

      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 font-medium text-brand-ink">{value}</p>
      </div>
    </div>
  );
}

export default async function BatchDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getBatchById(id);

  if (result.status === "error") {
    return (
      <section className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <Package className="mx-auto size-12 text-muted-foreground" />
        <h1 className="mt-5 text-2xl font-bold text-brand-ink">
          Unable to load this harvest
        </h1>
        <p className="mt-2 text-muted-foreground">
          Something went wrong while retrieving the harvest details.
          Please try again later.
        </p>
        <Link
          href="/batches"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-green px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-green-dark"
        >
          <ArrowLeft className="size-4" />
          Back to marketplace
        </Link>
      </section>
    );
  }

  const batch = result.batch;
  const availableKg = Math.max(
    0,
    batch.availableKg - batch.reservedKg
  );

  return (
    <div className="bg-brand-surface/50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/batches"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-brand-green"
        >
          <ArrowLeft className="size-4" />
          Back to marketplace
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
          {/* Harvest image */}
          <div className="overflow-hidden rounded-2xl border border-border bg-white">
            <div className="relative aspect-[4/3]">
              {batch.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={batch.image}
                  alt={`${batch.cropName} harvest`}
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center bg-brand-surface">
                  <Leaf className="size-20 text-brand-green/30" />
                </div>
              )}

              <span className="absolute left-4 top-4 rounded-full bg-white px-4 py-2 text-xs font-semibold text-brand-green shadow-sm">
                {batch.category}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 p-5 sm:p-6">
              <DetailItem
                icon={CalendarDays}
                label="Expected harvest"
                value={formatDate(batch.harvestDate)}
              />
              <DetailItem
                icon={MapPin}
                label="Harvest location"
                value={batch.district}
              />
            </div>
          </div>

          {/* Harvest information */}
          <div className="flex flex-col">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-brand-green">
                <Leaf className="size-4" />
                {batch.cropName}
              </div>

              <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-brand-ink sm:text-4xl">
                {batch.title}
              </h1>

              <p className="mt-4 leading-7 text-muted-foreground">
                {batch.description ||
                  "Fresh harvest directly from the farm. Contact the marketplace operator for more information."}
              </p>
            </div>

            {/* Price and availability */}
            <div className="mt-7 rounded-2xl border border-border bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Price per kilogram
                  </p>
                  <p className="mt-1 text-3xl font-bold text-brand-green">
                    ৳{formatPrice(batch.pricePerKg)}
                    <span className="ml-1 text-sm font-medium text-muted-foreground">
                      / kg
                    </span>
                  </p>
                </div>

                <div className="rounded-full bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700">
                  <CheckCircle2 className="mr-1 inline size-3.5" />
                  Available for pre-order
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-5">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Available quantity
                  </p>
                  <p className="mt-1 text-xl font-bold text-brand-ink">
                    {formatPrice(availableKg)} kg
                  </p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground">
                    Minimum order
                  </p>
                  <p className="mt-1 text-xl font-bold text-brand-ink">
                    {formatPrice(batch.minOrderKg)} kg
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3 border-t border-border pt-5">
                <DetailItem
                  icon={Package}
                  label="Total harvest quantity"
                  value={`${formatPrice(batch.totalKg)} kg`}
                />
                <DetailItem
                  icon={Truck}
                  label="Delivery charge"
                  value={`৳${formatPrice(batch.deliveryCharge)}`}
                />
              </div>
            </div>

            {/* Operator information */}
            <div className="mt-5 rounded-2xl border border-border bg-white p-5 sm:p-6">
              <h2 className="font-semibold text-brand-ink">
                Harvest provider
              </h2>

              <div className="mt-4 flex items-start gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-surface text-brand-green">
                  <ShoppingBasket className="size-5" />
                </div>

                <div className="min-w-0">
                  <p className="font-semibold text-brand-ink">
                    {batch.farmName || batch.operatorName}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {batch.operatorName}
                  </p>
                  {batch.operatorEmail && (
                    <p className="mt-1 break-all text-sm text-muted-foreground">
                      {batch.operatorEmail}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Pre-order status */}
            <div className="mt-5 rounded-xl border border-brand-green/15 bg-brand-green/5 p-4">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 size-5 shrink-0 text-brand-green" />
                <div>
                  <p className="font-semibold text-brand-ink">
                    Pre-order checkout coming soon
                  </p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    You can explore the harvest details now. The buyer
                    ordering and payment flow will be connected in a
                    later development phase.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
