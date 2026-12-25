"use client";

import shared from "@/app/shared.module.css";
import { useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { Pill } from "@/components/scoreboard/kit";
import { PageHeader, PillTabs, ConfirmModal } from "@/components/admin/AdminKit";
import { useAdminGds, useAdminSeminars, useCancelGdAsAdmin, useCancelSeminarAsAdmin } from "@/lib/queries/admin";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { humanStatus } from "@/lib/event-status";
import { CancelReferenceButton } from "./shared";

export function SeminarsTab() {
  const { showToast } = useToast();
  const seminars = useAdminSeminars();
  const cancelSeminar = useCancelSeminarAsAdmin();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ id: string; title: string } | null>(null);

  async function handleCancel() {
    if (!pending) return;
    setBusyId(pending.id);
    try {
      await cancelSeminar.mutateAsync(pending.id);
      showToast("Seminar cancelled, every registrant refunded");
      setPending(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't cancel that seminar — try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  if (seminars.isLoading) return <Skeleton height={200} />;
  if (seminars.isError) return <p className={shared.error}>Couldn&apos;t load seminars.</p>;

  return (
    <>
      <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
              <th style={{ padding: 8 }}>Title</th>
              <th style={{ padding: 8 }}>Scheduled</th>
              <th style={{ padding: 8 }}>Status</th>
              <th style={{ padding: 8 }} />
            </tr>
          </thead>
          <tbody>
            {seminars.data?.map((seminar) => (
              <tr key={seminar.id} style={{ borderBottom: "1px solid var(--line)" }}>
                <td style={{ padding: 8, fontWeight: 700 }} translate="no">{seminar.title}</td>
                <td style={{ padding: 8 }}>{new Date(seminar.scheduledAt).toLocaleString(intlLocale())}</td>
                <td style={{ padding: 8 }}>
                  <Pill tone={seminar.status === "cancelled" ? "danger" : seminar.status === "completed" ? "success" : "outline"}>
                    {humanStatus(seminar.status)}
                  </Pill>
                </td>
                <td style={{ padding: 8 }}>
                  <CancelReferenceButton
                    status={seminar.status}
                    busy={busyId === seminar.id}
                    onCancel={() => setPending({ id: seminar.id, title: seminar.title })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {seminars.data?.length === 0 && <p className={shared.muted}>No seminars yet.</p>}
      </div>

      <ConfirmModal
        open={pending !== null}
        title="Cancel and refund everyone"
        body={`This is all or nothing, cancelling "${pending?.title}" refunds every registrant in full immediately. There is no partial refund option, and this cannot be reversed from here.`}
        confirmLabel="Cancel and refund all"
        cancelLabel="Go back"
        danger
        busy={busyId === pending?.id}
        onConfirm={handleCancel}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

export function GdsTab() {
  const { showToast } = useToast();
  const gds = useAdminGds();
  const cancelGd = useCancelGdAsAdmin();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ id: string; topic: string } | null>(null);

  async function handleCancel() {
    if (!pending) return;
    setBusyId(pending.id);
    try {
      await cancelGd.mutateAsync(pending.id);
      showToast("GD cancelled, organizer and every participant refunded");
      setPending(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't cancel that gd — try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  if (gds.isLoading) return <Skeleton height={200} />;
  if (gds.isError) return <p className={shared.error}>Couldn&apos;t load GDs.</p>;

  return (
    <>
      <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
              <th style={{ padding: 8 }}>Topic</th>
              <th style={{ padding: 8 }}>Scheduled</th>
              <th style={{ padding: 8 }}>Status</th>
              <th style={{ padding: 8 }} />
            </tr>
          </thead>
          <tbody>
            {gds.data?.map((gd) => (
              <tr key={gd.id} style={{ borderBottom: "1px solid var(--line)" }}>
                <td style={{ padding: 8, fontWeight: 700 }} translate="no">{gd.topic}</td>
                <td style={{ padding: 8 }}>{new Date(gd.scheduledAt).toLocaleString(intlLocale())}</td>
                <td style={{ padding: 8 }}>
                  <Pill tone={gd.status === "cancelled" ? "danger" : gd.status === "completed" ? "success" : "outline"}>{humanStatus(gd.status)}</Pill>
                </td>
                <td style={{ padding: 8 }}>
                  <CancelReferenceButton status={gd.status} busy={busyId === gd.id} onCancel={() => setPending({ id: gd.id, topic: gd.topic })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {gds.data?.length === 0 && <p className={shared.muted}>No GDs yet.</p>}
      </div>

      <ConfirmModal
        open={pending !== null}
        title="Cancel and refund everyone"
        body={`This is all or nothing, cancelling "${pending?.topic}" refunds the organizer and every participant in full immediately. There is no partial refund option, and this cannot be reversed from here.`}
        confirmLabel="Cancel and refund all"
        cancelLabel="Go back"
        danger
        busy={busyId === pending?.id}
        onConfirm={handleCancel}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

export function SeminarsGdsSection() {
  const [tab, setTab] = useState<"seminars" | "gds">("seminars");
  return (
    <div>
      <PageHeader title="Seminars and group discussions" />
      <PillTabs tabs={[{ key: "seminars", label: "Seminars" }, { key: "gds", label: "Group discussions" }]} active={tab} onChange={setTab} />
      {tab === "seminars" ? <SeminarsTab /> : <GdsTab />}
    </div>
  );
}

/* ------------------------------- Communications ------------------------------ */
