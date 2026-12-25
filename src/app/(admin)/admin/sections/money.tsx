"use client";

import shared from "@/app/shared.module.css";
import { useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { Pill } from "@/components/scoreboard/kit";
import { PageHeader, PillTabs } from "@/components/admin/AdminKit";
import { AdminUserName } from "@/components/admin/AdminUserName";
import { useAdminPayouts } from "@/lib/queries/admin";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { humanStatus } from "@/lib/event-status";
import { centsToRupees } from "./shared";

export function PayoutsSection() {
  const [statusTab, setStatusTab] = useState<"all" | "pending" | "held" | "completed" | "failed" | "withheld">("all");
  const payouts = useAdminPayouts(statusTab === "all" ? undefined : statusTab);
  const rows = payouts.data ?? [];

  return (
    <div>
      <PageHeader title="Payout ledger" />
      <PillTabs
        tabs={[
          { key: "all", label: "All" },
          { key: "pending", label: "Pending" },
          { key: "held", label: "Held" },
          { key: "completed", label: "Completed" },
          { key: "withheld", label: "Withheld" },
          { key: "failed", label: "Failed" },
        ]}
        active={statusTab}
        onChange={setStatusTab}
      />
      {payouts.isLoading && <Skeleton height={200} />}
      {payouts.isError && <p className={shared.error}>Couldn&apos;t load payouts.</p>}
      {payouts.isSuccess && (
        <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>User</th>
                <th style={{ padding: 8 }}>Amount</th>
                <th style={{ padding: 8 }}>Status</th>
                <th style={{ padding: 8 }}>Hold until</th>
                <th style={{ padding: 8 }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }}><AdminUserName userId={p.userId} /></td>
                  <td style={{ padding: 8 }}>{centsToRupees(p.amountCents)}</td>
                  <td style={{ padding: 8 }}><Pill tone={p.status === "completed" ? "success" : p.status === "failed" || p.status === "withheld" ? "danger" : "neutral"}>{humanStatus(p.status)}</Pill></td>
                  <td style={{ padding: 8 }} className={shared.muted}>{p.holdUntil ? new Date(p.holdUntil).toLocaleString(intlLocale()) : "—"}</td>
                  <td style={{ padding: 8 }} className={shared.muted}>{new Date(p.createdAt).toLocaleDateString(intlLocale())}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className={shared.muted}>No payouts in this status.</p>}
        </div>
      )}
    </div>
  );
}
