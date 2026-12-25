"use client";

import shared from "@/app/shared.module.css";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { Pill } from "@/components/scoreboard/kit";
import { PageHeader } from "@/components/admin/AdminKit";
import { useAdminLogLevels, useSetAdminLogLevel } from "@/lib/queries/admin";

export const LOG_LEVELS = ["info", "debug", "error"] as const;

export function LoggingSection() {
  const { showToast } = useToast();
  const levels = useAdminLogLevels();
  const setLevel = useSetAdminLogLevel();
  const rows = levels.data ?? [];

  async function handleChange(service: string, level: string) {
    try {
      await setLevel.mutateAsync({ service, level });
      showToast(`${service} log level set to ${level}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't change that service's log level.", "error");
    }
  }

  return (
    <div>
      <PageHeader title="Logging" />
      <p className={shared.muted} style={{ marginBottom: 16 }}>
        Runtime-mutable verbosity per service — no redeploy needed. This project&apos;s severity ordering is
        info (most verbose) &lt; debug &lt; error (least verbose).
      </p>
      {levels.isLoading && <Skeleton height={200} />}
      {levels.isError && <p className={shared.error}>Couldn&apos;t load log levels.</p>}
      {levels.isSuccess && (
        <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>Service</th>
                <th style={{ padding: 8 }}>Current level</th>
                <th style={{ padding: 8 }}>Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.service} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }} translate="no">{s.service}</td>
                  <td style={{ padding: 8 }}>
                    {s.level ? <Pill tone="neutral"><span translate="no">{s.level}</span></Pill> : <Pill tone="danger">unreachable</Pill>}
                  </td>
                  <td style={{ padding: 8, display: "flex", gap: 6 }}>
                    {LOG_LEVELS.map((lvl) => (
                      <Button
                        key={lvl}
                        type="button"
                        variant={s.level === lvl ? "primary" : "secondary"}
                        style={{ width: "auto", padding: "4px 10px", fontSize: 12 }}
                        disabled={setLevel.isPending || !s.level}
                        onClick={() => handleChange(s.service, lvl)}
                      >
                        <span translate="no">{lvl}</span>
                      </Button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
