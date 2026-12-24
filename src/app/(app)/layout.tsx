"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useHydrated } from "@/lib/use-hydrated";
import { useIsAdmin } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const isAdmin = useIsAdmin();

  // useAuth() reports isLoggedIn=false on the very first client render (its
  // useSyncExternalStore server snapshot can't see localStorage) -- redirecting on
  // that alone bounces a genuinely logged-in user to /login on every reload before
  // hydration catches up. Wait one tick past hydration before trusting a "false".
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    if (!isLoggedIn) {
      router.replace("/login");
    } else if (isAdmin) {
      // an admin/superadmin account is for the admin dashboard only -- it should never
      // land in the regular user-facing app, even by direct URL, same as the reverse
      // guard in (admin)/layout.tsx that bounces a non-admin out of /admin
      router.replace("/admin");
    }
  }, [hydrated, isLoggedIn, isAdmin, router]);

  if (!hydrated || !isLoggedIn || isAdmin) return null;

  return <AppShell>{children}</AppShell>;
}
