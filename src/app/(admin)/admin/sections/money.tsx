"use client";

import shared from "@/app/shared.module.css";
import { paymentTypeLabel } from "@/lib/admin-labels";
import { useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { Pill } from "@/components/scoreboard/kit";
import { PageHeader, PillTabs, Panel } from "@/components/admin/AdminKit";
import { AdminUserName } from "@/components/admin/AdminUserName";
import { useAdminPayouts, useAdminRevenue } from "@/lib/queries/admin";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { humanStatus } from "@/lib/event-status";
import { centsToRupees } from "./shared";

export function RevenueSection() {
  const revenue = useAdminRevenue();
  const rows = revenue.data ?? [];
  const totalFeeCents = rows.reduce((sum, r) => sum + r.totalFeeCents, 0);
  const totalCount = rows.reduce((sum, r) => sum + r.count, 0);

  return (
    <div>
      <PageHeader title="Revenue dashboard" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 24 }}>
        <Panel><b style={{ fontFamily: "var(--font-numeric)", fontSize: 24, fontWeight: 700 }}>{centsToRupees(totalFeeCents)}</b><span className={shared.muted}> platform fees, all time</span></Panel>
        <Panel><b style={{ fontFamily: "var(--font-numeric)", fontSize: 24, fontWeight: 700 }}>{totalCount}</b><span className={shared.muted}> completed transactions</span></Panel>
        <Panel><b style={{ fontFamily: "var(--font-numeric)", fontSize: 24, fontWeight: 700 }}>{rows.length}</b><span className={shared.muted}> day/type rows</span></Panel>
      </div>

      {revenue.isLoading && <Skeleton height={200} />}
      {revenue.isError && <p className={shared.error}>Couldn&apos;t load revenue data.</p>}
      {revenue.isSuccess && (
        <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>Day</th>
                <th style={{ padding: 8 }}>Type</th>
                <th style={{ padding: 8 }}>Platform fee</th>
                <th style={{ padding: 8 }}>Transactions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.day}-${r.type}`} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }}>{r.day}</td>
                  <td style={{ padding: 8 }} className={shared.muted}>{paymentTypeLabel(r.type)}</td>
                  <td style={{ padding: 8 }}>{centsToRupees(r.totalFeeCents)}</td>
                  <td style={{ padding: 8 }}>{r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className={shared.muted}>No completed transactions yet.</p>}
        </div>
      )}
    </div>
  );
}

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
