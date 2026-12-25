"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Loader2 } from "lucide-react";

type ConfirmTone = "green" | "gold" | "danger";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  processing?: boolean;
  onConfirm: () => void;
};

const CONFIRM_CLASSES: Record<ConfirmTone, string> = {
  green: "bg-brand-green text-white hover:bg-brand-green-dark",
  gold: "bg-brand-gold text-[#26372d] hover:bg-[#e8a92f]",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "green",
  processing = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (processing && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-stone-950/40 backdrop-blur-[2px]" />
        <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stone-200 bg-white p-6 shadow-xl outline-none">
          <AlertDialog.Title className="text-base font-bold text-stone-900">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm leading-6 text-stone-500">
            {description}
          </AlertDialog.Description>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
            <AlertDialog.Close
              disabled={processing}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {cancelLabel}
            </AlertDialog.Close>
            <button
              type="button"
              disabled={processing}
              onClick={onConfirm}
              className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${CONFIRM_CLASSES[tone]}`}
            >
              {processing ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Processing...
                </>
              ) : (
                confirmLabel
              )}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
