import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { UserProfile } from "@/components/dashboard/user-profile";


export const instant = false;

export const metadata = {
  title: "Admin Profile | KrishiHaat",
};

export default async function AdminProfilePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role: string = session.user.role ?? "user";

  if (role !== "admin") {
    if (role === "operator") {
      redirect("/operator/dashboard");
    }
    if (role === "user") {
      redirect("/dashboard");
    }
    redirect("/");
  }

  return <UserProfile role="admin" />;
}
