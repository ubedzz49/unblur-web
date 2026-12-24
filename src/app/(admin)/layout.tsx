"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useHydrated } from "@/lib/use-hydrated";
import { useIsAdmin } from "@/lib/auth";

// The admin dashboard gets its own persistent left sidebar (see admin/Sidebar.tsx), not the
// main app's top nav or the centered `.wrap` column -- so this layout stays a thin guard and
// lets the page render the full-bleed sidebar+main grid itself.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const isAdmin = useIsAdmin();
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    if (!isLoggedIn) {
      router.replace("/login");
    } else if (!isAdmin) {
      // a real, logged-in user who just isn't an admin -- send them to their own home,
      // not back to login (they're not doing anything wrong)
      router.replace("/home");
    }
  }, [hydrated, isLoggedIn, isAdmin, router]);

  if (!hydrated || !isLoggedIn || !isAdmin) return null;

  return <>{children}</>;
}
