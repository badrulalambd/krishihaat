import type { Metadata } from "next";
import { AiAssistantChat } from "@/components/chat/ai-assistant-chat";

export const metadata: Metadata = {
  title: "KrishiHaat AI Assistant",
  description:
    "Ask the KrishiHaat AI Assistant about live harvest batches, crop availability, prices, pre-ordering, and farming guidance.",
};

export default function AiAssistantPage() {
  return (
    <div className="bg-brand-surface">
      <div className="mx-auto w-full max-w-7xl px-4 pt-10 pb-4 sm:px-6 lg:px-8 lg:pt-12">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          KrishiHaat AI Assistant
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          AI Assistant
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
          Get answers about currently available harvest batches, crop prices,
          districts, and harvest dates, plus guidance on pre-ordering, payments,
          delivery, and general farming questions.
        </p>
      </div>

      <AiAssistantChat />
    </div>
  );
}
