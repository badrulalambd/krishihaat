import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { UserProfile } from "@/components/dashboard/user-profile";

export const instant = false;

export const metadata = {
  title: "Profile | KrishiHaat",
};

export default async function BuyerProfilePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role: string = session.user.role ?? "user";

  if (role === "operator") {
    redirect("/operator/dashboard");
  }

  if (role === "admin") {
    redirect("/admin/dashboard");
  }

  if (role !== "user") {
    redirect("/");
  }

  return <UserProfile role="user" />;
}
