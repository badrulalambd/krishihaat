import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminCrops } from "@/components/dashboard/admin-crops";

export const instant = false;

export const metadata = {
  title: "Manage Crops | KrishiHaat",
};

export default async function AdminCropsPage() {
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

  return <AdminCrops />;
}
