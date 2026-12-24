import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in | KrishiHaat",
};

const RETURN_URL_ORIGIN = "http://krishihaat.local";

function resolveReturnTo(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;

  if (!candidate || /[\\\x00-\x1F\x7F]/.test(candidate)) {
    return "/dashboard";
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/dashboard";
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate, RETURN_URL_ORIGIN);
  } catch {
    return "/dashboard";
  }

  if (parsed.origin !== RETURN_URL_ORIGIN) {
    return "/dashboard";
  }

  if (parsed.pathname === "/login" || parsed.pathname === "/login/") {
    return "/dashboard";
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const returnTo = resolveReturnTo(params.next);

  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted-foreground">Loading...</p>}>
      <LoginForm returnTo={returnTo} />
    </Suspense>
  );
}
