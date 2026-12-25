"use client";

import shared from "@/app/shared.module.css";
import { auditActionLabel, targetTypeLabel } from "@/lib/admin-labels";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, Panel } from "@/components/admin/AdminKit";
import { Section } from "@/components/admin/nav";
import { useAdminAiNotes, useAdminComplaints, useAdminExpertiseOptions, useAuditLog } from "@/lib/queries/admin";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { qaBtnStyle } from "./shared";

export function OverviewSection({ onNavigate }: { onNavigate: (s: Section) => void }) {
  const complaints = useAdminComplaints("open");
  const auditLog = useAuditLog();
  const failedAiNotes = useAdminAiNotes("failed");
  const expertise = useAdminExpertiseOptions();

  const taxonomyCount = expertise.data?.reduce((n, t) => n + t.levels.length, 0);

  const kpis: { value: string; label: string; alert?: boolean }[] = [
    { value: complaints.data ? String(complaints.data.length) : "—", label: "open complaints", alert: true },
    { value: taxonomyCount !== undefined ? String(taxonomyCount) : "—", label: "taxonomy entries" },
    { value: failedAiNotes.data ? String(failedAiNotes.data.length) : "—", label: "failed AI-notes deliveries" },
  ];

  return (
    <div>
      <PageHeader title="Overview" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 34 }}>
        {kpis.map((kpi) => (
          <div key={kpi.label} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 14, padding: 20 }}>
            <b
              className="num"
              style={{ fontSize: 26, display: "block", color: kpi.alert ? "var(--coral)" : "var(--violet)", marginBottom: 4 }}
            >
              {kpi.value}
            </b>
            <span style={{ fontSize: 12, color: "var(--dim)" }}>{kpi.label}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 20, marginBottom: 30 }}>
        <Panel>
          <h3 style={{ fontSize: 14.5, marginBottom: 16 }}>Recent admin activity</h3>
          {auditLog.isLoading && <Skeleton height={120} />}
          {auditLog.isError && <p className={shared.error}>Couldn&apos;t load recent activity.</p>}
          {auditLog.data?.length === 0 && <p className={shared.muted}>No admin actions recorded yet.</p>}
          {auditLog.data?.slice(0, 10).map((entry) => (
            <div
              key={entry.id}
              style={{ display: "flex", justifyContent: "space-between", padding: "11px 0", borderBottom: "1px solid var(--line)", fontSize: 12.5, gap: 12 }}
            >
              <span>
                {auditActionLabel(entry.action)} · {targetTypeLabel(entry.targetType)}{" "}
                <span translate="no">{entry.targetId.slice(0, 8)}</span>
              </span>
              <span style={{ color: "var(--dim)", whiteSpace: "nowrap" }}>
                {entry.adminUsername}, {new Date(entry.createdAt).toLocaleString(intlLocale())}
              </span>
            </div>
          ))}
        </Panel>

        <Panel>
          <h3 style={{ fontSize: 14.5, marginBottom: 16 }}>Quick actions</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button type="button" className="qa-btn" style={qaBtnStyle} onClick={() => onNavigate("users")}>
              Search a user
            </button>
            <button type="button" style={qaBtnStyle} onClick={() => onNavigate("complaints")}>
              Review open complaints{complaints.data ? `, ${complaints.data.length} waiting` : ""}
            </button>
            <button type="button" style={qaBtnStyle} onClick={() => onNavigate("taxonomy")}>
              Add a taxonomy entry
            </button>
            <button type="button" style={qaBtnStyle} onClick={() => onNavigate("communications")}>
              Send a message to a user
            </button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
