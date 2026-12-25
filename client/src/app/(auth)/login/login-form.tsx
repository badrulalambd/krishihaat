"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { Eye, EyeOff, Leaf, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginValues = z.infer<typeof loginSchema>;
type FieldName = keyof LoginValues;

type FormState = {
  email: string;
  password: string;
};

const initialFormState: FormState = {
  email: "",
  password: "",
};

const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";
const SESSION_TOKEN_ERROR =
  "We couldn't refresh your session token. Please sign in again to continue.";

type LoginFormProps = {
  returnTo?: string;
};

async function storeSessionJwt() {
  const { data, error } = await authClient.$fetch<{ token: string }>("/token", {
    method: "GET",
  });

  if (error || !data?.token) {
    return false;
  }

  sessionStorage.setItem(JWT_STORAGE_KEY, data.token);
  window.dispatchEvent(new Event(JWT_CHANGE_EVENT));
  return true;
}

function getFieldErrors(values: FormState) {
  const result = loginSchema.safeParse(values);
  if (result.success) {
    return {} as Partial<Record<FieldName, string>>;
  }

  const fieldErrors: Partial<Record<FieldName, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in fieldErrors)) {
      fieldErrors[field as FieldName] = issue.message;
    }
  }
  return fieldErrors;
}

function getRoleDashboardHref(role: string | undefined) {
  switch (role) {
    case "admin":
      return "/admin/dashboard";
    case "operator":
      return "/operator/dashboard";
    case "user":
    default:
      return "/dashboard";
  }
}

export function LoginForm({ returnTo }: LoginFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialFormState);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let hadSession = false;

    async function restoreExistingSession() {
      try {
        const { data: session } = await authClient.getSession();
        if (!session || cancelled) {
          return;
        }
        hadSession = true;

        const jwtStored = await storeSessionJwt();
        if (!jwtStored) {
          if (!cancelled) {
            setFormError(SESSION_TOKEN_ERROR);
          }
          return;
        }

        if (!cancelled) {
          const destination =
            returnTo ??
            getRoleDashboardHref(String(session.user.role ?? "user"));

          router.replace(destination);
          router.refresh();
        }
      } catch {
        if (hadSession && !cancelled) {
          setFormError(SESSION_TOKEN_ERROR);
        }
      }
    }

    void restoreExistingSession();
    return () => {
      cancelled = true;
    };
  }, [returnTo, router]);

  function updateField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field as FieldName]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field as FieldName];
      return next;
    });
    setFormError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);

    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(getFieldErrors(form));
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await authClient.signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setFormError(error.message || "Invalid email or password. Please try again.");
        return;
      }

      const { data: currentSession } = await authClient.getSession();

      if (!currentSession) {
        setFormError(
          "Unable to retrieve your account session. Please try again."
        );
        return;
      }

      const jwtStored = await storeSessionJwt();

      if (!jwtStored) {
        setFormError(SESSION_TOKEN_ERROR);
        return;
      }

      const destination =
        returnTo ??
        getRoleDashboardHref(String(currentSession.user.role ?? "user"));

      router.push(destination);
      router.refresh();
    } catch {
      setFormError("Something went wrong while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="flex items-center gap-3">
          <div className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-xl">
            <Leaf className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">KrishiHaat</p>
            <p className="text-muted-foreground text-sm">Fresh from local farms</p>
          </div>
        </div>

        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-2xl tracking-tight">Welcome back</CardTitle>
            <CardDescription className="text-sm leading-6">
              Sign in to your KrishiHaat account.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              {formError ? (
                <div
                  className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-4 py-3 text-sm"
                  role="alert"
                >
                  {formError}
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                  disabled={isSubmitting}
                  required
                />
                {fieldErrors.email ? (
                  <p id="email-error" className="text-destructive text-sm">
                    {fieldErrors.email}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Your password"
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "password-error" : undefined}
                    disabled={isSubmitting}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    disabled={isSubmitting}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p id="password-error" className="text-destructive text-sm">
                    {fieldErrors.password}
                  </p>
                ) : null}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-center border-t pt-6">
            <p className="text-muted-foreground text-sm">
              Don&apos;t have an account?{" "}
              <Link href="/register" className="text-foreground font-medium underline underline-offset-4">
                Create one
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
