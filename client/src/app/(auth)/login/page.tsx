
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in | KrishiHaat",
};

const RETURN_URL_ORIGIN = "http://krishihaat.local";

function resolveReturnTo(
  value: string | string[] | undefined
): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;

  if (!candidate || /[\\\x00-\x1F\x7F]/.test(candidate)) {
    return undefined;
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return undefined;
  }

  let parsed: URL;

  try {
    parsed = new URL(candidate, RETURN_URL_ORIGIN);
  } catch {
    return undefined;
  }

  if (parsed.origin !== RETURN_URL_ORIGIN) {
    return undefined;
  }

  if (parsed.pathname === "/login" || parsed.pathname === "/login/") {
    return undefined;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

type LoginPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

async function LoginPageContent({
  searchParams,
}: LoginPageProps) {
  const params = await searchParams;
  const returnTo = resolveReturnTo(params.next);

  return <LoginForm returnTo={returnTo} />;
}

export default function LoginPage({
  searchParams,
}: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-muted-foreground">
          Loading...
        </p>
      }
    >
      <LoginPageContent searchParams={searchParams} />
    </Suspense>
  );
}
