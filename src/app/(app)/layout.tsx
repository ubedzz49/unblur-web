"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useIsAdmin } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

function noopSubscribe() {
  return () => {};
}

/** True once past the client's first render. Server/first-paint snapshot is false,
 * every snapshot after that is true -- gives us a one-tick "hydration done" flag
 * without setState-in-effect (same pattern as useIsLoggedIn in lib/auth.ts). */
function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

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
