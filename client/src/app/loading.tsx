import { Leaf } from "lucide-react";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="relative flex min-h-svh flex-1 items-center justify-center overflow-hidden bg-brand-surface px-4 py-16"
    >
      <span className="sr-only">Loading KrishiHaat, please wait.</span>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl motion-safe:animate-pulse" />
        <div className="absolute bottom-[-4rem] right-[-3rem] h-44 w-44 rounded-full bg-brand-gold/15 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
      </div>

      <div className="relative flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative mb-8 flex size-24 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-primary/10 bg-white/70 shadow-sm backdrop-blur-sm" />
          <div className="absolute inset-0 rounded-full border-2 border-primary/10 border-t-primary motion-safe:animate-spin motion-reduce:animate-none" />
          <div className="absolute inset-[10px] rounded-full border border-brand-gold/30 border-b-brand-gold/70 motion-safe:animate-[spin_1.8s_linear_infinite_reverse] motion-reduce:animate-none" />
          <div className="relative flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
            <Leaf className="size-6" aria-hidden="true" />
          </div>
        </div>

        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
          KrishiHaat
        </p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Preparing your harvest view
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
          Gathering fresh marketplace details for you. This will only take a
          moment.
        </p>

        <div
          aria-hidden="true"
          className="mt-8 flex items-center gap-2"
        >
          <span className="size-2 rounded-full bg-primary/70 motion-safe:animate-bounce motion-reduce:animate-none [animation-delay:0ms]" />
          <span className="size-2 rounded-full bg-primary/50 motion-safe:animate-bounce motion-reduce:animate-none [animation-delay:150ms]" />
          <span className="size-2 rounded-full bg-brand-gold/80 motion-safe:animate-bounce motion-reduce:animate-none [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}
