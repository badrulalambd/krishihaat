import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Leaf } from "lucide-react";
import { LogoutButton } from "./logout-button";

export const metadata = {
  title: "Dashboard | KrishiHaat",
};

async function DashboardContent() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const { user } = session;
  const role = user.role ?? "user";

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-xl">
              <Leaf className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight">KrishiHaat</p>
              <p className="text-muted-foreground text-sm">Temporary dashboard</p>
            </div>
          </div>
          <LogoutButton />
        </header>

        <section className="bg-card text-card-foreground rounded-xl border py-6 shadow-sm">
          <div className="grid gap-1.5 px-6">
            <h1 className="text-2xl font-semibold tracking-tight">Account overview</h1>
            <p className="text-muted-foreground text-sm">
              Your account details from the current server session.
            </p>
          </div>
          <div className="px-6 pt-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <dt className="text-muted-foreground text-sm">Name</dt>
                <dd className="text-sm font-medium">{user.name}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-muted-foreground text-sm">Email</dt>
                <dd className="text-sm font-medium break-all">{user.email}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-muted-foreground text-sm">Role</dt>
                <dd className="text-sm font-medium capitalize">{role}</dd>
              </div>
              {role === "operator" ? (
                <div className="space-y-1">
                  <dt className="text-muted-foreground text-sm">Verification status</dt>
                  <dd className="text-sm font-medium">
                    {user.isVerified ? "Verified" : "Pending verification"}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted-foreground">Loading dashboard...</p>}>
      <DashboardContent />
    </Suspense>
  );
}
