"use client";

import shared from "@/app/shared.module.css";
import { auditActionLabel, targetTypeLabel } from "@/lib/admin-labels";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { Card } from "@/components/scoreboard/kit";
import { PageHeader, Panel } from "@/components/admin/AdminKit";
import { useIsSuperadmin } from "@/lib/auth";
import { Section } from "@/components/admin/nav";
import { useAuditLog, useGatewayRoutes, useUpdateGatewayRoutes } from "@/lib/queries/admin";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { modalInputStyle } from "./shared";

export function GatewaySubSection() {
  const { showToast } = useToast();
  const routes = useGatewayRoutes();
  const updateRoutes = useUpdateGatewayRoutes();
  const [draft, setDraft] = useState<string | null>(null);

  const currentJson = draft ?? (routes.data ? JSON.stringify(routes.data, null, 2) : "");

  async function handleSave() {
    try {
      const parsed = JSON.parse(currentJson);
      await updateRoutes.mutateAsync(parsed);
      showToast("Gateway routing table updated");
      setDraft(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't update the routing table — check the JSON.", "error");
    }
  }

  if (routes.isLoading) return <Skeleton height={120} />;
  if (routes.isError) return <p className={shared.error}>Couldn&apos;t load the gateway&apos;s routing table.</p>;

  return (
    <Card className="p-5">
      <p style={{ fontWeight: 700, marginBottom: 8 }}>Gateway routing table</p>
      <p className={shared.muted} style={{ marginBottom: 12 }}>
        Live only: a change here is lost when the gateway restarts, which reloads the routes from its configuration.
        Use this for a temporary operational change, not a permanent one.
      </p>
      <textarea value={currentJson} onChange={(e) => setDraft(e.target.value)} rows={14} style={{ ...modalInputStyle, fontFamily: "monospace" }} />
      <Button onClick={handleSave} status={updateRoutes.isPending ? "loading" : "idle"} loadingLabel="Saving…">
        Save
      </Button>
    </Card>
  );
}

export function AccessControlSection({ onNavigate }: { onNavigate: (s: Section) => void }) {
  const isSuperadmin = useIsSuperadmin();
  return (
    <div>
      <PageHeader title="Access control" />
      <Panel style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 14.5, marginBottom: 10 }}>Admin accounts</h3>
        <p className={shared.muted} style={{ marginBottom: 14 }}>
          Creating and revoking admin accounts lives on the Users page&apos;s &quot;Admin accounts&quot; tab so there&apos;s
          one place to manage every account, human or admin.
        </p>
        <Button type="button" variant="secondary" style={{ width: "auto" }} onClick={() => onNavigate("users")}>
          Manage admin accounts
        </Button>
      </Panel>

      {isSuperadmin ? (
        <div>
          <div style={{ fontSize: 13, color: "var(--dim)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 12 }}>
            Infra, not for daily use
          </div>
          <GatewaySubSection />
        </div>
      ) : (
        <Panel>
          <p className={shared.muted}>The gateway&apos;s live routing table is a superadmin-only, infrequent operational tool. It isn&apos;t shown here for your role.</p>
        </Panel>
      )}
    </div>
  );
}

/* --------------------------------- Audit log --------------------------------- */

export function AuditLogSection() {
  const auditLog = useAuditLog();

  return (
    <div>
      <PageHeader title="Audit log" />
      {auditLog.isLoading && <Skeleton height={200} />}
      {auditLog.isError && <p className={shared.error}>Couldn&apos;t load the audit log.</p>}
      {auditLog.isSuccess && (
        <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>When</th>
                <th style={{ padding: 8 }}>Admin</th>
                <th style={{ padding: 8 }}>Action</th>
                <th style={{ padding: 8 }}>Target</th>
              </tr>
            </thead>
            <tbody>
              {auditLog.data?.map((entry) => (
                <tr key={entry.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }}>{new Date(entry.createdAt).toLocaleString(intlLocale())}</td>
                  <td style={{ padding: 8 }}>{entry.adminUsername}</td>
                  <td style={{ padding: 8 }}>{auditActionLabel(entry.action)}</td>
                  <td style={{ padding: 8 }}>
                    {targetTypeLabel(entry.targetType)} <span translate="no">{entry.targetId}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {auditLog.data?.length === 0 && <p className={shared.muted}>No admin actions recorded yet.</p>}
        </div>
      )}
    </div>
  );
}

/* --------------------------------- Page shell -------------------------------- */
