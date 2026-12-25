"use client";

import shared from "@/app/shared.module.css";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { Card, Pill } from "@/components/scoreboard/kit";
import { PageHeader, PillTabs, ConfirmModal, Panel } from "@/components/admin/AdminKit";
import { AdminRole } from "@/lib/api";
import { useIsSuperadmin } from "@/lib/auth";
import {
  useAdminUsers,
  useAdminUsersList,
  useBlockAdminUser,
  useCreateAdminUser,
  useRevokeAdminUser,
  useUnblockAdminUser,
} from "@/lib/queries/admin";
import { formatDate } from "./shared";

export function AllUsersTab() {
  const { showToast } = useToast();
  const users = useAdminUsers();
  const blockUser = useBlockAdminUser();
  const unblockUser = useUnblockAdminUser();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "blocked">("all");
  const [pendingTarget, setPendingTarget] = useState<{ id: string; email: string; name: string; blocked: boolean } | null>(null);

  async function handleConfirm() {
    if (!pendingTarget) return;
    setBusyId(pendingTarget.id);
    try {
      if (pendingTarget.blocked) {
        await unblockUser.mutateAsync(pendingTarget.email);
        showToast("User unblocked");
      } else {
        await blockUser.mutateAsync(pendingTarget.email);
        showToast("User blocked");
      }
      setPendingTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't update that user — try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  function requestToggle(id: string, email: string | null, name: string, blocked: boolean) {
    if (!email) {
      showToast("This user has no email on file, so they can't be blocked this way.", "error");
      return;
    }
    setPendingTarget({ id, email, name, blocked });
  }

  if (users.isLoading) return <Skeleton height={200} />;
  if (users.isError) {
    return (
      <Card className="p-5">
        <h3>Couldn&apos;t load users</h3>
        <Button type="button" onClick={() => users.refetch()}>
          Try again
        </Button>
      </Card>
    );
  }

  const filtered = (users.data ?? []).filter((u) => {
    if (status === "active" && u.blockedAt) return false;
    if (status === "blocked" && !u.blockedAt) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${u.name ?? ""} ${u.email ?? ""} ${u.phone ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <>
      <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or phone"
          style={{ flex: 1, minWidth: 220, background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8, padding: "11px 14px", color: "var(--paper)", fontSize: 13.5 }}
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8, padding: "11px 14px", color: "var(--paper)", fontSize: 13.5 }}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>

      <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
              <th style={{ padding: 8 }}>User</th>
              <th style={{ padding: 8 }}>Phone</th>
              <th style={{ padding: 8 }}>Joined</th>
              <th style={{ padding: 8 }}>Status</th>
              <th style={{ padding: 8 }} />
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} style={{ borderBottom: "1px solid var(--line)" }}>
                <td style={{ padding: 8 }}>
                  {u.name ?? <span className={shared.muted}>—</span>}
                  <br />
                  <span style={{ color: "var(--dim)", fontSize: 11.5 }}>{u.email ?? "—"}</span>
                </td>
                <td style={{ padding: 8 }}>{u.phone ?? <span className={shared.muted}>—</span>}</td>
                <td style={{ padding: 8 }}>{formatDate(u.createdAt)}</td>
                <td style={{ padding: 8 }}>
                  <Pill tone={u.blockedAt ? "danger" : "success"}>{u.blockedAt ? "Blocked" : "Active"}</Pill>
                </td>
                <td style={{ padding: 8 }}>
                  <Button
                    type="button"
                    variant="secondary"
                    style={{ width: "auto" }}
                    disabled={busyId === u.id}
                    onClick={() => requestToggle(u.id, u.email, u.name ?? u.email ?? "this user", Boolean(u.blockedAt))}
                  >
                    {u.blockedAt ? "Unblock" : "Block"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className={shared.muted}>No users match.</p>}
      </div>

      <ConfirmModal
        open={pendingTarget !== null && !pendingTarget.blocked}
        title="Block this user"
        body={`This stops ${pendingTarget?.name} from logging in with OTP or password. Their data and content stay intact, this only locks account access, and can be reversed with unblock.`}
        confirmLabel="Block user"
        danger
        busy={busyId === pendingTarget?.id}
        onConfirm={handleConfirm}
        onCancel={() => setPendingTarget(null)}
      />
      <ConfirmModal
        open={pendingTarget !== null && pendingTarget.blocked}
        title="Unblock this user"
        body={`This restores ${pendingTarget?.name}'s ability to log in with OTP or password. Nothing else changes.`}
        confirmLabel="Unblock user"
        busy={busyId === pendingTarget?.id}
        onConfirm={handleConfirm}
        onCancel={() => setPendingTarget(null)}
      />
    </>
  );
}

// superadmin-only: manage other admin accounts (Version 9 RBAC)
export function AdminAccountsTab() {
  const { showToast } = useToast();
  const isSuperadmin = useIsSuperadmin();
  const admins = useAdminUsersList();
  const createAdmin = useCreateAdminUser();
  const revokeAdmin = useRevokeAdminUser();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("admin");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<{ id: string; username: string } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createAdmin.mutateAsync({ username, password, role });
      showToast(`Admin account "${username}" created`);
      setUsername("");
      setPassword("");
      setRole("admin");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't create that admin account — try again.", "error");
    }
  }

  async function handleRevoke() {
    if (!pendingRevoke) return;
    setBusyId(pendingRevoke.id);
    try {
      await revokeAdmin.mutateAsync(pendingRevoke.id);
      showToast(`Revoked ${pendingRevoke.username}'s admin access`);
      setPendingRevoke(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't revoke that admin account — try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {!isSuperadmin && (
        <Panel>
          <p className={shared.muted}>
            Only superadmins can create or revoke admin accounts. You can still see the list below; the backend
            independently enforces this too.
          </p>
        </Panel>
      )}

      {isSuperadmin && (
        <Card className="p-5">
          <p style={{ fontWeight: 700, marginBottom: 12 }}>Create admin account</p>
          <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Input label="Username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value as AdminRole)} style={{ padding: 8, borderRadius: 4 }}>
                <option value="admin">admin</option>
                <option value="superadmin">superadmin</option>
              </select>
            </label>
            <Button type="submit" status={createAdmin.isPending ? "loading" : "idle"} loadingLabel="Creating…">
              Create
            </Button>
          </form>
        </Card>
      )}

      {admins.isLoading && <Skeleton height={120} />}
      {admins.isError && <p className={shared.error}>Couldn&apos;t load admin accounts.</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {admins.data?.map((admin) => (
          <Card key={admin.id} className="p-5">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <p style={{ fontWeight: 700, marginBottom: 4 }}>{admin.username}</p>
                <Pill tone={admin.role === "superadmin" ? "gold" : "neutral"}>{admin.role}</Pill>
              </div>
              {isSuperadmin && (
                <Button
                  variant="secondary"
                  onClick={() => setPendingRevoke({ id: admin.id, username: admin.username })}
                  status={busyId === admin.id ? "loading" : "idle"}
                  loadingLabel="Revoking…"
                >
                  Revoke
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <ConfirmModal
        open={pendingRevoke !== null}
        title="Revoke admin access"
        body={`This immediately removes ${pendingRevoke?.username}'s admin login. It doesn't touch any of their past actions in the audit log, and a new admin account can be created for them again later if needed.`}
        confirmLabel="Revoke access"
        danger
        busy={busyId === pendingRevoke?.id}
        onConfirm={handleRevoke}
        onCancel={() => setPendingRevoke(null)}
      />
    </div>
  );
}

export function UsersSection() {
  const [tab, setTab] = useState<"all" | "admins">("all");
  return (
    <div>
      <PageHeader title="Users" />
      <PillTabs tabs={[{ key: "all", label: "All users" }, { key: "admins", label: "Admin accounts" }]} active={tab} onChange={setTab} />
      {tab === "all" ? <AllUsersTab /> : <AdminAccountsTab />}
    </div>
  );
}

/* -------------------------------- Complaints -------------------------------- */
