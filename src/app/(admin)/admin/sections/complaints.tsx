"use client";

import shared from "@/app/shared.module.css";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { Card, Pill } from "@/components/scoreboard/kit";
import { PageHeader, PillTabs } from "@/components/admin/AdminKit";
import { AdminUserName } from "@/components/admin/AdminUserName";
import { ApiError, ComplaintOutcome, RecordingTrack } from "@/lib/api";
import {
  useAdminComplaintRecording,
  useAdminComplaints,
  useRefundBookingAsAdmin,
  useResolveAdminComplaint,
} from "@/lib/queries/admin";
import { formatDate, formatTime } from "./shared";

export function ComplaintCard({ complaintStatus }: { complaintStatus: "open" | "resolved" }) {
  const { showToast } = useToast();
  const complaints = useAdminComplaints(complaintStatus);
  const resolveComplaint = useResolveAdminComplaint();
  const getRecording = useAdminComplaintRecording();
  const refundBooking = useRefundBookingAsAdmin();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openResolveId, setOpenResolveId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<ComplaintOutcome>("upheld");
  // the recordings an admin has pulled, per complaint, played inline instead of in a new tab
  const [recordings, setRecordings] = useState<Record<string, RecordingTrack[]>>({});

  async function handleResolve(complaintId: string) {
    setBusyId(complaintId);
    try {
      await resolveComplaint.mutateAsync({ complaintId, outcome });
      showToast(`Complaint marked ${outcome}`);
      setOpenResolveId(null);
      setNote("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't resolve that complaint — try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleViewRecording(complaintId: string) {
    setBusyId(complaintId);
    try {
      const { url, tracks } = await getRecording.mutateAsync(complaintId);
      setRecordings((prev) => ({ ...prev, [complaintId]: tracks?.length ? tracks : [{ userId: null, startedAt: null, url }] }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        showToast("No recording available for this session (it may have already been deleted, or the recording window has closed).", "error");
      } else {
        showToast("Couldn't fetch the recording — try again.", "error");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleRefund(bookingId: string, complaintId: string) {
    setBusyId(complaintId);
    try {
      await refundBooking.mutateAsync(bookingId);
      showToast("Poster refunded");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't refund that booking — try again.", "error");
    } finally {
      setBusyId(null);
    }
  }

  if (complaints.isLoading) return <Skeleton height={200} />;
  if (complaints.isError) {
    return (
      <Card className="p-5">
        <h3>Couldn&apos;t load complaints</h3>
        <Button type="button" onClick={() => complaints.refetch()}>
          Try again
        </Button>
      </Card>
    );
  }
  if (complaints.data?.length === 0) {
    return (
      <Card className="p-5">
        <p className={shared.muted}>{complaintStatus === "open" ? "No open complaints." : "No resolved complaints yet."}</p>
      </Card>
    );
  }

  return (
    <>
      {complaints.data?.map((c) => (
        <Card key={c.id} className="p-5 mb-3">
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontWeight: 800, fontSize: 14 }}>Booking {c.bookingId.slice(0, 8)}</span>
            <Pill tone={c.status === "resolved" ? "neutral" : "live"}>
              {c.status === "resolved" ? `Resolved — ${c.outcome}` : "Open"}
            </Pill>
          </div>
          <p style={{ marginBottom: 8 }} translate="no">{c.reason}</p>
          <p className={shared.muted} style={{ marginBottom: 10, fontSize: 12 }}>
            Filed by <AdminUserName userId={c.complainantUserId} />, {formatDate(c.createdAt)}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button
              type="button"
              variant="secondary"
              style={{ width: "auto" }}
              disabled={busyId === c.id}
              onClick={() => handleViewRecording(c.id)}
            >
              Pull the recording
            </Button>
            {c.status === "open" && (
              <Button
                type="button"
                style={{ width: "auto" }}
                onClick={() => setOpenResolveId(openResolveId === c.id ? null : c.id)}
              >
                Resolve
              </Button>
            )}
            {/* upholding already refunds the poster, so a decided complaint has nothing to refund */}
            {c.status === "open" && (
              <Button
                type="button"
                variant="secondary"
                style={{ width: "auto" }}
                disabled={busyId === c.id}
                onClick={() => handleRefund(c.bookingId, c.id)}
              >
                Refund poster
              </Button>
            )}
          </div>

          {recordings[c.id] && (
            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
              {recordings[c.id].map((track) => (
                <div key={track.url}>
                  <p className={shared.muted} style={{ fontSize: 12, marginBottom: 4 }}>
                    {track.userId ? <AdminUserName userId={track.userId} /> : "Whole session"}
                    {track.startedAt ? `, from ${formatDate(track.startedAt)} ${formatTime(track.startedAt)}` : ""}
                  </p>
                  <audio controls preload="none" src={track.url} style={{ width: "100%" }} />
                </div>
              ))}
            </div>
          )}

          {openResolveId === c.id && (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as ComplaintOutcome)}
                style={{ width: "100%", background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 8, padding: "10px 12px", color: "var(--paper)", fontSize: 13, marginBottom: 10 }}
              >
                <option value="upheld">Uphold, refund poster and fail payout</option>
                <option value="dismissed">Dismiss, release payout as normal</option>
              </select>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Outcome note, kept in the audit log"
                rows={3}
                style={{ width: "100%", background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 8, padding: "10px 12px", color: "var(--paper)", fontSize: 13, marginBottom: 10, fontFamily: "inherit" }}
              />
              <Button type="button" status={busyId === c.id ? "loading" : "idle"} loadingLabel="Confirming…" onClick={() => handleResolve(c.id)}>
                Confirm outcome
              </Button>
            </div>
          )}
        </Card>
      ))}
    </>
  );
}

export function ComplaintsSection() {
  const [tab, setTab] = useState<"open" | "resolved">("open");
  return (
    <div>
      <PageHeader title="Complaints" />
      <PillTabs tabs={[{ key: "open", label: "Open" }, { key: "resolved", label: "Resolved" }]} active={tab} onChange={setTab} />
      <ComplaintCard complaintStatus={tab} />
    </div>
  );
}

/* --------------------------------- Taxonomy --------------------------------- */
