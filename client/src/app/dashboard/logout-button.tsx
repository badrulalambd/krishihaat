"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

const JWT_STORAGE_KEY = "krishihaat_jwt";
const JWT_CHANGE_EVENT = "krishihaat:jwt-change";

export function LogoutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);
    setError(null);

    try {
      const { error } = await authClient.signOut();

      if (error) {
        setError(error.message || "Unable to sign out. Please try again.");
        return;
      }

      sessionStorage.removeItem(JWT_STORAGE_KEY);
      window.dispatchEvent(new Event(JWT_CHANGE_EVENT));
      router.push("/login");
      router.refresh();
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button type="button" variant="outline" onClick={handleSignOut} disabled={isSigningOut}>
        {isSigningOut ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Signing out...
          </>
        ) : (
          "Sign out"
        )}
      </Button>
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
