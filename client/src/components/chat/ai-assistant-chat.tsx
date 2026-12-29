"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, Bot, RotateCcw, Send, Sparkles, Trash2 } from "lucide-react";
import { AiMarkdownMessage } from "@/components/chat/ai-markdown-message";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NEXT_PUBLIC_API_URL } from "@/lib/api-auth";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type ChatApiResponse = {
  success?: boolean;
  message?: string;
};

const STARTER_QUESTIONS = [
  "Which harvest batches are currently available?",
  "Show available vegetables.",
  "Which crops are available in my district?",
  "How does KrishiHaat pre-ordering work?",
  "How can I become an operator?",
];

const MAX_INPUT_LENGTH = 1000;
const MAX_HISTORY_MESSAGES = 8;
const DEFAULT_ERROR_MESSAGE =
  "The AI assistant couldn't respond right now. Please try again.";
const NETWORK_ERROR_MESSAGE =
  "Couldn't reach the AI assistant. Please check your connection and try again.";

function createMessageId(role: ChatMessage["role"]) {
  return `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getResponseErrorMessage(body: unknown, status: number) {
  if (
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof (body as ChatApiResponse).message === "string" &&
    (body as ChatApiResponse).message?.trim()
  ) {
    return (body as ChatApiResponse).message!.trim();
  }

  return status === 429
    ? "Too many chat requests. Please wait a moment and try again."
    : DEFAULT_ERROR_MESSAGE;
}

export function AiAssistantChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);

  const messagesRef = useRef<ChatMessage[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const setConversation = (
    next: ChatMessage[] | ((current: ChatMessage[]) => ChatMessage[])
  ) => {
    const resolved = typeof next === "function" ? next(messagesRef.current) : next;
    messagesRef.current = resolved;
    setMessages(resolved);
  };

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    const container = scrollAreaRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, isLoading, error]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim().slice(0, MAX_INPUT_LENGTH);
    if (!text || inFlightRef.current) return;

    inFlightRef.current = true;
    const previousMessages = messagesRef.current;
    setConversation([...previousMessages, { id: createMessageId("user"), role: "user", content: text }]);
    setInput("");
    setError(null);
    setFailedPrompt(null);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${NEXT_PUBLIC_API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: previousMessages.slice(-MAX_HISTORY_MESSAGES).map(({ role, content }) => ({
            role,
            content,
          })),
        }),
        signal: controller.signal,
      });

      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        // Non-JSON responses fall back to a generic friendly error.
      }

      const reply =
        body && typeof body === "object" && "message" in body
          ? (body as ChatApiResponse).message?.trim() ?? ""
          : "";

      if (!response.ok || !(body as ChatApiResponse | null)?.success || !reply) {
        throw new Error(getResponseErrorMessage(body, response.status));
      }

      setConversation((current) => [
        ...current,
        { id: createMessageId("assistant"), role: "assistant", content: reply },
      ]);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(
        caught instanceof TypeError
          ? NETWORK_ERROR_MESSAGE
          : caught instanceof Error && caught.message
            ? caught.message
            : DEFAULT_ERROR_MESSAGE
      );
      setFailedPrompt(text);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        inFlightRef.current = false;
        setIsLoading(false);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void sendMessage(input);
    }
  }

  function handleClear() {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
    setIsLoading(false);
    setError(null);
    setFailedPrompt(null);
    setInput("");
    setConversation([]);
  }

  function handleRetry() {
    if (!failedPrompt || inFlightRef.current) return;
    setConversation((current) => {
      const last = current[current.length - 1];
      return last?.role === "user" && last.content === failedPrompt
        ? current.slice(0, -1)
        : current;
    });
    void sendMessage(failedPrompt);
  }

  const hasConversation = messages.length > 0;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-brand-surface/60 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-semibold text-brand-ink">KrishiHaat AI Assistant</p>
              <p className="text-xs text-muted-foreground">
                Live harvest insights &amp; general farming guidance
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClear}
            disabled={!hasConversation && !input}
            className="h-9 gap-1.5"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Clear conversation
          </Button>
        </div>

        <div
          ref={scrollAreaRef}
          role="log"
          aria-live="polite"
          aria-label="Chat messages"
          className="h-[min(60vh,520px)] min-h-[320px] space-y-4 overflow-y-auto px-4 py-5 sm:px-6"
        >
          {!hasConversation ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Bot className="size-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-brand-ink">
                How can I help you today?
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Ask about live harvest batches, crop availability, prices, or how
                KrishiHaat pre-orders, payments, and deliveries work.
              </p>

              <div className="mt-6 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
                {STARTER_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendMessage(question)}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-auto min-h-11 whitespace-normal px-4 py-2.5 text-left text-sm font-medium"
                    )}
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((item) =>
              item.role === "user" ? (
                <div key={item.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground shadow-sm">
                    {item.content}
                  </div>
                </div>
              ) : (
                <div key={item.id} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Sparkles className="size-4" aria-hidden="true" />
                  </span>
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-md border border-border/80 bg-brand-surface px-4 py-3 text-sm leading-6 text-foreground">
                    <AiMarkdownMessage content={item.content} />
                  </div>
                </div>
              )
            )
          )}

          {isLoading ? (
            <div className="flex items-start gap-2.5" aria-live="polite">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <div className="flex items-center gap-3 rounded-2xl rounded-bl-md border border-border/80 bg-brand-surface px-4 py-3">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="size-1.5 animate-pulse rounded-full bg-primary [animation-delay:0ms]" />
                  <span className="size-1.5 animate-pulse rounded-full bg-primary [animation-delay:150ms]" />
                  <span className="size-1.5 animate-pulse rounded-full bg-primary [animation-delay:300ms]" />
                </span>
                <span className="text-xs text-muted-foreground">
                  KrishiHaat AI is thinking...
                </span>
              </div>
            </div>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="mx-4 mb-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive sm:mx-6"
          >
            <span className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </span>
            {failedPrompt ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRetry}
                className="h-8 gap-1.5 border-destructive/30 bg-white text-destructive hover:bg-destructive/5"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit}
          className="border-t border-border/80 bg-white px-4 py-4 sm:px-6"
        >
          <label htmlFor="ai-assistant-message" className="sr-only">
            Your message
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <textarea
              id="ai-assistant-message"
              rows={2}
              value={input}
              maxLength={MAX_INPUT_LENGTH}
              disabled={isLoading}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about available harvests, crops, prices, or KrishiHaat..."
              className="min-h-11 w-full min-w-0 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-xs outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="h-11 gap-2 px-5"
            >
              <Send className="size-4" aria-hidden="true" />
              {isLoading ? "Sending..." : "Send"}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Press Enter to send, Shift + Enter for a new line. Answers combine
            live harvest listings with general agricultural guidance.
          </p>
        </form>
      </div>
    </div>
  );
}
