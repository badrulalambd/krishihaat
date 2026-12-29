"use client";

import { createContext, useContext } from "react";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

const InCodeBlockContext = createContext(false);

// Remove needless escaped Markdown characters outside code spans and fenced blocks.
function normalizeMarkdown(content: string) {
  const segments = content.split(/(```[\s\S]*?```|`[^`\n]*`)/g);
  return segments
    .map((segment, index) =>
      index % 2 === 1
        ? segment
        : segment.replace(/\\([*_~`#[\]])/g, "$1")
    )
    .join("");
}

function MarkdownPre({ children }: { children?: React.ReactNode }) {
  return (
    <InCodeBlockContext.Provider value={true}>
      <div className="my-2.5 overflow-x-auto rounded-lg border border-border/80 bg-background/80 p-3 first:mt-0 last:mb-0">
        <pre className="m-0 whitespace-pre bg-transparent p-0 font-mono text-[13px] leading-6 text-foreground">
          {children}
        </pre>
      </div>
    </InCodeBlockContext.Provider>
  );
}

function MarkdownCode({ className, children, ...props }: React.ComponentProps<"code">) {
  const inCodeBlock = useContext(InCodeBlockContext);
  const isBlock =
    inCodeBlock ||
    Boolean(className?.includes("language-")) ||
    String(children ?? "").includes("\n");

  return (
    <code
      className={cn(
        isBlock
          ? "font-mono text-[13px]"
          : "rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[0.85em] text-primary",
        className
      )}
      {...props}
    >
      {children}
    </code>
  );
}

const linkClassName =
  "font-medium text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:text-primary/80 hover:decoration-primary";

function getInternalHref(href: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function MarkdownLink({ href, children }: React.ComponentProps<"a">) {
  if (!href) {
    return <span>{children}</span>;
  }

  const internalHref = getInternalHref(href);
  if (internalHref) {
    return (
      <Link href={internalHref} className={linkClassName}>
        {children}
      </Link>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      className={linkClassName}
    >
      {children}
    </a>
  );
}

const markdownComponents: Components = {
  p: ({ children }) => (
    <p className="my-2 leading-6 first:mt-0 last:mb-0">{children}</p>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="opacity-70">{children}</del>,
  h1: ({ children }) => (
    <h3 className="mb-1.5 mt-3 text-base font-semibold leading-6 text-foreground first:mt-0">
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h3 className="mb-1.5 mt-3 text-[15px] font-semibold leading-6 text-foreground first:mt-0">
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-3 text-sm font-semibold leading-6 text-foreground first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-1 mt-2.5 text-sm font-semibold leading-6 text-foreground first:mt-0">
      {children}
    </h4>
  ),
  h5: ({ children }) => (
    <h5 className="mb-1 mt-2.5 text-sm font-semibold leading-6 text-foreground first:mt-0">
      {children}
    </h5>
  ),
  h6: ({ children }) => (
    <h6 className="mb-1 mt-2.5 text-sm font-semibold leading-6 text-foreground first:mt-0">
      {children}
    </h6>
  ),
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 first:mt-0 last:mb-0 [&_ul]:my-1 [&_ul]:list-[circle]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 first:mt-0 last:mb-0 [&_ol]:my-1">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="leading-6 marker:text-primary/70">{children}</li>
  ),
  a: MarkdownLink,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-primary/40 pl-3 italic text-muted-foreground first:mt-0 last:mb-0">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-3 border-border/80" />,
  pre: MarkdownPre,
  code: MarkdownCode,
  table: ({ children }) => (
    <div className="my-2.5 w-full overflow-x-auto rounded-lg border border-border/80 first:mt-0 last:mb-0">
      <table className="w-full border-collapse text-left text-[13px] leading-6">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-brand-surface/80">{children}</thead>
  ),
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => (
    <tr className="border-b border-border/80 last:border-b-0">{children}</tr>
  ),
  th: ({ children }) => (
    <th className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 align-top text-foreground">{children}</td>
  ),
  img: ({ alt }) => (
    <span className="text-xs text-muted-foreground">
      [Image{alt ? `: ${alt}` : ""}]
    </span>
  ),
};

type AiMarkdownMessageProps = {
  content: string;
};

export function AiMarkdownMessage({ content }: AiMarkdownMessageProps) {
  const normalized = normalizeMarkdown(content.trim());
  if (!normalized) {
    return <span className="text-muted-foreground">No response content available.</span>;
  }

  return (
    <div className="break-words whitespace-normal">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
