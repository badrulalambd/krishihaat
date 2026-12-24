"use client";

import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { Info, ShoppingBasket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type PreOrderFormProps = {
  _id: string;
  cropName: string;
  pricePerKg: number;
  deliveryCharge: number;
  minOrderKg: number;
  availableKg: number;
};

type TouchedFields = {
  quantity: boolean;
  buyerPhone: boolean;
  deliveryAddress: boolean;
  deliveryDistrict: boolean;
};

const fieldClassName = "h-10 bg-white";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatBdt(value: number) {
  return `৳${formatNumber(value)}`;
}

export function PreOrderForm({
  _id,
  cropName,
  pricePerKg,
  deliveryCharge,
  minOrderKg,
  availableKg,
}: PreOrderFormProps) {
  const idPrefix = useId();
  const [quantity, setQuantity] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryDistrict, setDeliveryDistrict] = useState("");
  const [touched, setTouched] = useState<TouchedFields>({
    quantity: false,
    buyerPhone: false,
    deliveryAddress: false,
    deliveryDistrict: false,
  });

  const hasQuantityInput = quantity.trim() !== "";
  const parsedQuantity = Number(quantity);
  const isNumericQuantity = hasQuantityInput && Number.isFinite(parsedQuantity);

  function getQuantityError() {
    if (!hasQuantityInput) {
      return touched.quantity ? "Enter a quantity in kilograms." : "";
    }
    if (!isNumericQuantity || parsedQuantity <= 0) {
      return "Enter a valid quantity greater than 0 kg.";
    }
    if (parsedQuantity < minOrderKg) {
      return `Minimum order is ${formatNumber(minOrderKg)} kg.`;
    }
    if (parsedQuantity > availableKg) {
      return `Only ${formatNumber(availableKg)} kg is available for this harvest.`;
    }
    return "";
  }

  const quantityError = getQuantityError();
  const phoneError =
    touched.buyerPhone && !buyerPhone.trim() ? "Buyer phone number is required." : "";
  const addressError =
    touched.deliveryAddress && !deliveryAddress.trim() ? "Delivery address is required." : "";
  const districtError =
    touched.deliveryDistrict && !deliveryDistrict.trim() ? "Delivery district is required." : "";

  const validQuantity = !quantityError && isNumericQuantity ? parsedQuantity : 0;
  const subtotal = Math.round(validQuantity * pricePerKg * 100) / 100;
  const total = Math.round((subtotal + deliveryCharge) * 100) / 100;

  function handleChange(
    setter: (value: string) => void,
    field: keyof TouchedFields
  ): (event: ChangeEvent<HTMLInputElement>) => void {
    return (event) => {
      setter(event.target.value);
      if (!touched[field]) {
        setTouched((current) => ({ ...current, [field]: true }));
      }
    };
  }

  function handleBlur(field: keyof TouchedFields) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  const quantityFieldId = `${idPrefix}-quantity`;
  const phoneFieldId = `${idPrefix}-phone`;
  const addressFieldId = `${idPrefix}-address`;
  const districtFieldId = `${idPrefix}-district`;

  return (
    <section
      data-batch-id={_id}
      aria-labelledby={`${idPrefix}-title`}
      className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
          <ShoppingBasket className="size-5" aria-hidden="true" />
        </div>
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-brand-green uppercase">
            <span className="size-1.5 rounded-full bg-brand-gold" aria-hidden="true" />
            Buyer pre-order
          </p>
          <h2 id={`${idPrefix}-title`} className="mt-1 text-xl font-semibold text-brand-ink sm:text-2xl">
            Reserve {cropName}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose your quantity and delivery details to preview your order total.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
        <div className="space-y-4">
          <div>
            <Label htmlFor={quantityFieldId} className="mb-2 text-foreground">
              Quantity (kg)
            </Label>
            <Input
              id={quantityFieldId}
              name="quantityKg"
              type="number"
              inputMode="decimal"
              min={minOrderKg}
              max={availableKg}
              step="any"
              placeholder={`Minimum ${formatNumber(minOrderKg)} kg`}
              value={quantity}
              onChange={handleChange(setQuantity, "quantity")}
              onBlur={() => handleBlur("quantity")}
              aria-invalid={Boolean(quantityError)}
              aria-describedby={`${quantityFieldId}-hint${quantityError ? ` ${quantityFieldId}-error` : ""}`}
              className={fieldClassName}
            />
            <p id={`${quantityFieldId}-hint`} className="mt-1.5 text-xs text-muted-foreground">
              Minimum {formatNumber(minOrderKg)} kg · {formatNumber(availableKg)} kg available
            </p>
            {quantityError && (
              <p id={`${quantityFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {quantityError}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor={phoneFieldId} className="mb-2 text-foreground">
              Buyer phone number
            </Label>
            <Input
              id={phoneFieldId}
              name="buyerPhone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="e.g. 01XXXXXXXXX"
              value={buyerPhone}
              onChange={handleChange(setBuyerPhone, "buyerPhone")}
              onBlur={() => handleBlur("buyerPhone")}
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? `${phoneFieldId}-error` : undefined}
              className={fieldClassName}
            />
            {phoneError && (
              <p id={`${phoneFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {phoneError}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor={addressFieldId} className="mb-2 text-foreground">
              Delivery address
            </Label>
            <Input
              id={addressFieldId}
              name="deliveryAddress"
              type="text"
              autoComplete="street-address"
              maxLength={250}
              placeholder="House, road, and area"
              value={deliveryAddress}
              onChange={handleChange(setDeliveryAddress, "deliveryAddress")}
              onBlur={() => handleBlur("deliveryAddress")}
              aria-invalid={Boolean(addressError)}
              aria-describedby={addressError ? `${addressFieldId}-error` : undefined}
              className={fieldClassName}
            />
            {addressError && (
              <p id={`${addressFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {addressError}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor={districtFieldId} className="mb-2 text-foreground">
              Delivery district
            </Label>
            <Input
              id={districtFieldId}
              name="deliveryDistrict"
              type="text"
              autoComplete="address-level2"
              maxLength={100}
              placeholder="e.g. Dhaka"
              value={deliveryDistrict}
              onChange={handleChange(setDeliveryDistrict, "deliveryDistrict")}
              onBlur={() => handleBlur("deliveryDistrict")}
              aria-invalid={Boolean(districtError)}
              aria-describedby={districtError ? `${districtFieldId}-error` : undefined}
              className={fieldClassName}
            />
            {districtError && (
              <p id={`${districtFieldId}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
                {districtError}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-brand-surface/70 p-4 sm:p-5">
          <h3 className="text-base font-semibold text-brand-ink">Order summary</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {validQuantity > 0
              ? `${formatNumber(validQuantity)} kg × ${formatBdt(pricePerKg)}`
              : "Enter a valid quantity to see your total"}
          </p>

          <dl className="mt-5 space-y-3 text-sm" aria-live="polite">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Product subtotal</dt>
              <dd className="font-medium text-brand-ink">{formatBdt(subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Delivery charge</dt>
              <dd className="font-medium text-brand-ink">{formatBdt(deliveryCharge)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
              <dt className="font-semibold text-brand-ink">Total</dt>
              <dd className="text-lg font-bold text-brand-green">
                {validQuantity > 0 ? formatBdt(total) : "—"}
              </dd>
            </div>
          </dl>

          <Button
            type="submit"
            disabled
            aria-describedby={`${idPrefix}-submit-note`}
            className="mt-6 h-11 w-full text-sm"
          >
            Submit pre-order (coming soon)
          </Button>

          <p
            id={`${idPrefix}-submit-note`}
            className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground"
          >
            <Info className="mt-0.5 size-3.5 shrink-0 text-brand-green" aria-hidden="true" />
            Order submission and payment will be connected in the next phase. No order is placed yet.
          </p>
        </div>
      </form>
    </section>
  );
}
