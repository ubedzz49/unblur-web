"use client";

import { Button } from "@/components/ui/Button";
import { intlLocale } from "@/lib/i18n/intl-locale";

// Small helpers and modal pieces shared by the admin sections.
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(intlLocale(), { year: "numeric", month: "short", day: "numeric" });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(intlLocale(), { hour: "numeric", minute: "2-digit" });
}

/* --------------------------------- Overview -------------------------------- */

export const qaBtnStyle: React.CSSProperties = {
  background: "var(--surface-2)",
  border: "1px solid var(--line)",
  padding: "12px 14px",
  borderRadius: 10,
  fontSize: 13,
  textAlign: "left",
  color: "var(--paper)",
};

/* ---------------------------------- Users ---------------------------------- */

export const modalInputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 8,
  padding: "11px 13px",
  color: "var(--paper)",
  fontSize: 13.5,
  marginBottom: 12,
};

export const modalCancelStyle: React.CSSProperties = {
  flex: 1,
  padding: 11,
  borderRadius: 8,
  border: "1px solid var(--line)",
  background: "none",
  color: "var(--paper)",
  fontSize: 13,
};

export function modalConfirmStyle(): React.CSSProperties {
  return { flex: 1, padding: 11, borderRadius: 8, border: "none", background: "var(--violet)", color: "var(--ink-strong)", fontWeight: 600, fontSize: 13 };
}

export function ConfirmModalShell({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }} onClick={onClose}>
      <div
        style={{ background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 16, padding: 26, maxWidth: 420, width: "90%" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ fontFamily: "var(--font-heading), serif", fontSize: 18, marginBottom: 16 }}>{title}</h3>
        {children}
      </div>
    </div>
  );
}

/* ----------------------------- Seminars and GDs ----------------------------- */

export function CancelReferenceButton({ status, busy, onCancel }: { status: string; busy: boolean; onCancel: () => void }) {
  if (status === "completed" || status === "cancelled") return null;
  return (
    <Button variant="secondary" onClick={onCancel} status={busy ? "loading" : "idle"} loadingLabel="Cancelling…">
      Cancel
    </Button>
  );
}

export function centsToRupees(cents: number): string {
  return `₹${(cents / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
