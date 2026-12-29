"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

const registrationSchema = z
  .object({
    name: z.string().trim().min(1, "Full name is required."),
    email: z
      .string()
      .trim()
      .min(1, "Email is required.")
      .email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    role: z.enum(["user", "operator"], {
      message: "Please select an account type.",
    }),
    phone: z.string().trim().min(1, "Phone number is required."),
    district: z.string().trim().min(1, "District is required."),
    address: z.string().trim().min(1, "Address is required."),
    farmName: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (values.password !== values.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }

    if (values.role === "operator" && values.farmName.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["farmName"],
        message: "Farm name is required for operator accounts.",
      });
    }
  });

type RegistrationValues = z.infer<typeof registrationSchema>;
type FieldName = keyof RegistrationValues;

type FormState = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: "user" | "operator";
  phone: string;
  district: string;
  address: string;
  farmName: string;
};

const initialFormState: FormState = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  role: "user",
  phone: "",
  district: "",
  address: "",
  farmName: "",
};

function getFieldErrors(values: FormState) {
  const result = registrationSchema.safeParse(values);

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

export default function RegisterPage() {
  const router = useRouter();

  const [form, setForm] = useState<FormState>(initialFormState);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldName, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const isOperator = form.role === "operator";

  function updateField<K extends keyof FormState>(
    field: K,
    value: FormState[K]
  ) {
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
    setSuccessMessage(null);

    const parsed = registrationSchema.safeParse(form);

    if (!parsed.success) {
      setFieldErrors(getFieldErrors(form));
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await authClient.signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        role: parsed.data.role,
        phone: parsed.data.phone,
        district: parsed.data.district,
        address: parsed.data.address,
        ...(parsed.data.role === "operator"
          ? { farmName: parsed.data.farmName }
          : {}),
      });

      if (error) {
        setFormError(
          error.message ||
            "Registration failed. Please check your details and try again."
        );
        return;
      }

      if (data) {
        setSuccessMessage(
          "Account created successfully. You can now continue to the home page."
        );

        setForm(initialFormState);
        router.push("/");
        router.refresh();
      }
    } catch {
      setFormError(
        "Something went wrong while creating your account. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-full bg-muted/30 px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to Home
        </Link>

        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-2xl tracking-tight">
              Create your account
            </CardTitle>
            <CardDescription className="text-sm leading-6">
              Register as a buyer to shop local produce, or as an operator to
              manage a farm listing.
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

              {successMessage ? (
                <div
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                  role="status"
                >
                  {successMessage}
                </div>
              ) : null}

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="name">Full name</Label>
                  <Input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={
                      fieldErrors.name ? "name-error" : undefined
                    }
                    disabled={isSubmitting}
                    required
                  />
                  {fieldErrors.name ? (
                    <p id="name-error" className="text-destructive text-sm">
                      {fieldErrors.name}
                    </p>
                  ) : null}
                </div>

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
                    aria-describedby={
                      fieldErrors.email ? "email-error" : undefined
                    }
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
                  <Label htmlFor="phone">Phone number</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="01XXXXXXXXX"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={
                      fieldErrors.phone ? "phone-error" : undefined
                    }
                    disabled={isSubmitting}
                    required
                  />
                  {fieldErrors.phone ? (
                    <p id="phone-error" className="text-destructive text-sm">
                      {fieldErrors.phone}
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
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      value={form.password}
                      onChange={(e) => updateField("password", e.target.value)}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={
                        fieldErrors.password ? "password-error" : undefined
                      }
                      disabled={isSubmitting}
                      required
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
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

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={form.confirmPassword}
                      onChange={(e) =>
                        updateField("confirmPassword", e.target.value)
                      }
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      aria-describedby={
                        fieldErrors.confirmPassword
                          ? "confirmPassword-error"
                          : undefined
                      }
                      disabled={isSubmitting}
                      required
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      aria-pressed={showConfirmPassword}
                      disabled={isSubmitting}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword ? (
                    <p
                      id="confirmPassword-error"
                      className="text-destructive text-sm"
                    >
                      {fieldErrors.confirmPassword}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role">Account type</Label>
                  <select
                    id="role"
                    name="role"
                    value={form.role}
                    onChange={(e) =>
                      updateField("role", e.target.value as FormState["role"])
                    }
                    aria-invalid={Boolean(fieldErrors.role)}
                    aria-describedby={
                      fieldErrors.role ? "role-error" : undefined
                    }
                    disabled={isSubmitting}
                    className="border-input bg-transparent dark:bg-input/30 h-9 w-full min-w-0 rounded-lg border px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="user">Buyer</option>
                    <option value="operator">Operator</option>
                  </select>
                  {fieldErrors.role ? (
                    <p id="role-error" className="text-destructive text-sm">
                      {fieldErrors.role}
                    </p>
                  ) : null}
                </div>

                                <div className="space-y-2">
                  <Label htmlFor="district">District</Label>
                  <select
                    id="district"
                    name="district"
                    value={form.district}
                    onChange={(e) => updateField("district", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.district)}
                    aria-describedby={
                      fieldErrors.district ? "district-error" : undefined
                    }
                    disabled={isSubmitting}
                    required
                    className="border-input bg-transparent dark:bg-input/30 h-9 w-full min-w-0 rounded-lg border px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="" disabled>
                      Select your district
                    </option>
                    <option value="Bagerhat">Bagerhat</option>
                    <option value="Bandarban">Bandarban</option>
                    <option value="Barguna">Barguna</option>
                    <option value="Barishal">Barishal</option>
                    <option value="Bhola">Bhola</option>
                    <option value="Bogura">Bogura</option>
                    <option value="Brahmanbaria">Brahmanbaria</option>
                    <option value="Chandpur">Chandpur</option>
                    <option value="Chapai Nawabganj">Chapai Nawabganj</option>
                    <option value="Chattogram">Chattogram</option>
                    <option value="Chuadanga">Chuadanga</option>
                    <option value="Cox's Bazar">Cox&apos;s Bazar</option>
                    <option value="Cumilla">Cumilla</option>
                    <option value="Dhaka">Dhaka</option>
                    <option value="Dinajpur">Dinajpur</option>
                    <option value="Faridpur">Faridpur</option>
                    <option value="Feni">Feni</option>
                    <option value="Gaibandha">Gaibandha</option>
                    <option value="Gazipur">Gazipur</option>
                    <option value="Gopalganj">Gopalganj</option>
                    <option value="Habiganj">Habiganj</option>
                    <option value="Jamalpur">Jamalpur</option>
                    <option value="Jashore">Jashore</option>
                    <option value="Jhalokati">Jhalokati</option>
                    <option value="Jhenaidah">Jhenaidah</option>
                    <option value="Joypurhat">Joypurhat</option>
                    <option value="Khagrachhari">Khagrachhari</option>
                    <option value="Khulna">Khulna</option>
                    <option value="Kishoreganj">Kishoreganj</option>
                    <option value="Kurigram">Kurigram</option>
                    <option value="Kushtia">Kushtia</option>
                    <option value="Lakshmipur">Lakshmipur</option>
                    <option value="Lalmonirhat">Lalmonirhat</option>
                    <option value="Madaripur">Madaripur</option>
                    <option value="Magura">Magura</option>
                    <option value="Manikganj">Manikganj</option>
                    <option value="Meherpur">Meherpur</option>
                    <option value="Moulvibazar">Moulvibazar</option>
                    <option value="Munshiganj">Munshiganj</option>
                    <option value="Mymensingh">Mymensingh</option>
                    <option value="Naogaon">Naogaon</option>
                    <option value="Narail">Narail</option>
                    <option value="Narayanganj">Narayanganj</option>
                    <option value="Narsingdi">Narsingdi</option>
                    <option value="Natore">Natore</option>
                    <option value="Netrokona">Netrokona</option>
                    <option value="Nilphamari">Nilphamari</option>
                    <option value="Noakhali">Noakhali</option>
                    <option value="Pabna">Pabna</option>
                    <option value="Panchagarh">Panchagarh</option>
                    <option value="Patuakhali">Patuakhali</option>
                    <option value="Pirojpur">Pirojpur</option>
                    <option value="Rajbari">Rajbari</option>
                    <option value="Rajshahi">Rajshahi</option>
                    <option value="Rangamati">Rangamati</option>
                    <option value="Rangpur">Rangpur</option>
                    <option value="Satkhira">Satkhira</option>
                    <option value="Shariatpur">Shariatpur</option>
                    <option value="Sherpur">Sherpur</option>
                    <option value="Sirajganj">Sirajganj</option>
                    <option value="Sunamganj">Sunamganj</option>
                    <option value="Sylhet">Sylhet</option>
                    <option value="Tangail">Tangail</option>
                    <option value="Thakurgaon">Thakurgaon</option>
                  </select>
                  {fieldErrors.district ? (
                    <p id="district-error" className="text-destructive text-sm">
                      {fieldErrors.district}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    name="address"
                    type="text"
                    autoComplete="street-address"
                    placeholder="Your address"
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.address)}
                    aria-describedby={
                      fieldErrors.address ? "address-error" : undefined
                    }
                    disabled={isSubmitting}
                    required
                  />
                  {fieldErrors.address ? (
                    <p id="address-error" className="text-destructive text-sm">
                      {fieldErrors.address}
                    </p>
                  ) : null}
                </div>

                {isOperator ? (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="farmName">Farm name</Label>
                    <Input
                      id="farmName"
                      name="farmName"
                      type="text"
                      autoComplete="organization"
                      placeholder="Your farm name"
                      value={form.farmName}
                      onChange={(e) => updateField("farmName", e.target.value)}
                      aria-invalid={Boolean(fieldErrors.farmName)}
                      aria-describedby={
                        fieldErrors.farmName ? "farmName-error" : undefined
                      }
                      disabled={isSubmitting}
                      required={isOperator}
                    />
                    {fieldErrors.farmName ? (
                      <p
                        id="farmName-error"
                        className="text-destructive text-sm"
                      >
                        {fieldErrors.farmName}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    Creating account...
                  </>
                ) : (
                  "Create account"
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-center border-t pt-6">
            <p className="text-muted-foreground text-sm">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-foreground font-medium underline underline-offset-4 hover:text-primary"
              >
                Sign in
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
