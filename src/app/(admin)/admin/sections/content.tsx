"use client";

import shared from "@/app/shared.module.css";
import { useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { Pill } from "@/components/scoreboard/kit";
import { PageHeader, PillTabs } from "@/components/admin/AdminKit";
import { useAdminDoubts, useAdminResolverLeaderboard } from "@/lib/queries/admin";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { humanStatus } from "@/lib/event-status";

export function DoubtsSection() {
  const [statusTab, setStatusTab] = useState<"all" | "open" | "resolved" | "closed">("all");
  const doubts = useAdminDoubts(statusTab === "all" ? undefined : statusTab);
  const rows = doubts.data ?? [];

  return (
    <div>
      <PageHeader title="Doubts" />
      <PillTabs
        tabs={[
          { key: "all", label: "All" },
          { key: "open", label: "Open" },
          { key: "resolved", label: "Resolved" },
          { key: "closed", label: "Closed" },
        ]}
        active={statusTab}
        onChange={setStatusTab}
      />
      {doubts.isLoading && <Skeleton height={200} />}
      {doubts.isError && <p className={shared.error}>Couldn&apos;t load doubts.</p>}
      {doubts.isSuccess && (
        <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>Title</th>
                <th style={{ padding: 8 }}>Status</th>
                <th style={{ padding: 8 }}>Posted</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }} translate="no">{d.title}</td>
                  <td style={{ padding: 8 }}><Pill tone={d.status === "open" ? "neutral" : d.status === "resolved" ? "success" : "danger"}>{humanStatus(d.status)}</Pill></td>
                  <td style={{ padding: 8 }} className={shared.muted}>{new Date(d.createdAt).toLocaleString(intlLocale())}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className={shared.muted}>No doubts in this status.</p>}
        </div>
      )}
    </div>
  );
}

export function ReportsSection() {
  const leaderboard = useAdminResolverLeaderboard(20);
  const rows = leaderboard.data ?? [];

  return (
    <div>
      <PageHeader title="Reports" />
      <p className={shared.muted} style={{ marginBottom: 16 }}>
        Resolver leaderboard, ranked by lifetime minutes resolved.
      </p>
      {leaderboard.isLoading && <Skeleton height={200} />}
      {leaderboard.isError && <p className={shared.error}>Couldn&apos;t load the leaderboard.</p>}
      {leaderboard.isSuccess && (
        <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>#</th>
                <th style={{ padding: 8 }}>Resolver</th>
                <th style={{ padding: 8 }}>Minutes resolved</th>
                <th style={{ padding: 8 }}>Avg rating</th>
                <th style={{ padding: 8 }}>GD points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.userId} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }} className={shared.muted}>{i + 1}</td>
                  <td style={{ padding: 8 }}>{r.name ?? r.userId}</td>
                  <td style={{ padding: 8 }}>{r.minutesResolved}</td>
                  <td style={{ padding: 8 }}>{r.ratingCount > 0 ? r.avgRating.toFixed(1) : "—"}</td>
                  <td style={{ padding: 8 }}>{r.gdPoints.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className={shared.muted}>No resolvers with any minutes yet.</p>}
        </div>
      )}
    </div>
  );
}
