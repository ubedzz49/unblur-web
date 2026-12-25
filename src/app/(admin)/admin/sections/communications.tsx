"use client";

import shared from "@/app/shared.module.css";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { UserSearchSelect } from "@/components/ui/UserSearchSelect";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { Card } from "@/components/scoreboard/kit";
import { PageHeader, PillTabs, Panel } from "@/components/admin/AdminKit";
import { useAdminAiNotes, useRetryAdminAiNotes, useSendAdminNotification } from "@/lib/queries/admin";
import { formatDate, modalInputStyle } from "./shared";

export function NotificationsTab() {
  const { showToast } = useToast();
  const sendNotification = useSendAdminNotification();
  const [recipient, setRecipient] = useState<{ id: string; username: string; name: string | null } | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!recipient) {
      showToast("Pick a recipient first", "error");
      return;
    }
    try {
      await sendNotification.mutateAsync({ userId: recipient.id, title, body: body || undefined });
      showToast("Notification sent");
      setRecipient(null);
      setTitle("");
      setBody("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't send that notification — try again.", "error");
    }
  }

  return (
    <Panel style={{ maxWidth: 480 }}>
      <form onSubmit={handleSubmit}>
        <UserSearchSelect label="Recipient" value={recipient} onChange={setRecipient} />
        <p className={shared.muted} style={{ marginBottom: 4 }}>Title</p>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Notification title"
          required
          style={modalInputStyle}
        />
        <p className={shared.muted} style={{ marginBottom: 4 }}>Body (optional)</p>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          style={{ ...modalInputStyle, fontFamily: "inherit" }}
        />
        <Button type="submit" status={sendNotification.isPending ? "loading" : "idle"} loadingLabel="Sending…">
          Send notification
        </Button>
      </form>
    </Panel>
  );
}

export function AiNotesTab() {
  const { showToast } = useToast();
  // only failed deliveries are actionable here -- support doesn't need to browse
  // pending/generated/sent rows, just the ones that need a manual retry
  const deliveries = useAdminAiNotes("failed");
  const retryDelivery = useRetryAdminAiNotes();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleRetry(id: string) {
    setBusyId(id);
    try {
      await retryDelivery.mutateAsync(id);
      showToast("Delivery re-queued");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't retry that delivery — try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  if (deliveries.isLoading) return <Skeleton height={200} />;
  if (deliveries.isError) {
    return (
      <Card className="p-5">
        <h3>Couldn&apos;t load AI notes deliveries</h3>
        <Button type="button" onClick={() => deliveries.refetch()}>
          Try again
        </Button>
      </Card>
    );
  }
  if (deliveries.data?.length === 0) {
    return (
      <Card className="p-5">
        <p className={shared.muted}>No failed deliveries.</p>
      </Card>
    );
  }

  return (
    <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
            <th style={{ padding: 8 }}>Reference</th>
            <th style={{ padding: 8 }}>User</th>
            <th style={{ padding: 8 }}>Created</th>
            <th style={{ padding: 8 }} />
          </tr>
        </thead>
        <tbody>
          {deliveries.data?.map((d) => (
            <tr key={d.id} style={{ borderBottom: "1px solid var(--line)" }}>
              <td style={{ padding: 8 }}>
                {d.referenceType} {d.referenceId.slice(0, 8)}
              </td>
              <td style={{ padding: 8 }}>{d.userId.slice(0, 8)}</td>
              <td style={{ padding: 8 }}>{formatDate(d.createdAt)}</td>
              <td style={{ padding: 8 }}>
                <Button type="button" variant="secondary" style={{ width: "auto" }} disabled={busyId === d.id} onClick={() => handleRetry(d.id)}>
                  Retry
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CommunicationsSection() {
  const [tab, setTab] = useState<"send" | "aiNotes">("send");
  return (
    <div>
      <PageHeader title="Communications" />
      <PillTabs
        tabs={[{ key: "send", label: "Send notification" }, { key: "aiNotes", label: "AI notes retries" }]}
        active={tab}
        onChange={setTab}
      />
      {tab === "send" ? <NotificationsTab /> : <AiNotesTab />}
    </div>
  );
}

/* ------------------------------- Access control ------------------------------ */
