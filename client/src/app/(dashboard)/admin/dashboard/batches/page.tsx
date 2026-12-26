import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminBatches } from "@/components/dashboard/admin-batches";

export const instant = false;

export const metadata = {
  title: "All Batches | KrishiHaat",
};

export default async function AdminBatchesPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role: string = session.user.role ?? "user";

  if (role === "user") {
    redirect("/dashboard");
  }

  if (role === "operator") {
    redirect("/operator/dashboard");
  }

  if (role !== "admin") {
    redirect("/");
  }

  return <AdminBatches />;
}
