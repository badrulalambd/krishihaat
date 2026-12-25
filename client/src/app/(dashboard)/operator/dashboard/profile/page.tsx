import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { UserProfile } from "@/components/dashboard/user-profile";

export const metadata = {
  title: "Operator Profile | KrishiHaat",
};

export default async function OperatorProfilePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role: string = session.user.role ?? "user";

  if (role !== "operator") {
    if (role === "admin") {
      redirect("/admin/dashboard");
    }
    if (role === "user") {
      redirect("/dashboard");
    }
    redirect("/");
  }

  return <UserProfile role="operator" />;
}
