"use client";

import { usePublicUser } from "@/lib/queries/users";

/** A person's name for admin tables, falling back to username and then a short id; the full id stays in the tooltip. */
export function AdminUserName({ userId }: { userId: string }) {
  const user = usePublicUser(userId);
  const label = user.data?.name || user.data?.username || userId.slice(0, 8);
  return <span title={userId}>{label}</span>;
}
