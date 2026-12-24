"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useMe } from "@/lib/queries/users";
import { applyLook, resolveLook } from "@/lib/looks";

// Keeps the page in the signed-in person's look: their own choice, or the one picked for their
// age group and persona. The admin dashboard always uses the plain professional look.
export function LookApplier() {
  const me = useMe();
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;

  useEffect(() => {
    if (isAdmin) {
      applyLook({ theme: "professional", font: "clean" });
      return;
    }
    if (me.data) applyLook(resolveLook(me.data));
  }, [me.data, isAdmin]);

  return null;
}
