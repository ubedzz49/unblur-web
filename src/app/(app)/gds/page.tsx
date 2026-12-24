"use client";

import Link from "next/link";
import { useGdEligibility, useGds } from "@/lib/queries/gds";
import { PageTransition } from "@/components/ui/PageTransition";
import { Card, PageHeading, Pill } from "@/components/scoreboard/kit";
import type { Gd } from "@/lib/api";
import { intlLocale } from "@/lib/i18n/intl-locale";

function formatFee(cents: number): string {
  return cents === 0 ? "Free to join" : `₹${(cents / 100).toFixed(0)} entry`;
}

// Per-participant speaking cap: at most 1/10th of the room duration (matches
// gd-service's own rule, see NewGdPage) -- display-only.
function speakingCapMins(durationMins: number): number {
  return Math.round((durationMins / 10) * 10) / 10;
}

export default function GdsPage() {
  const gds = useGds(true);
  const eligibility = useGdEligibility();

  return (
    <PageTransition>
      <div className="mx-auto max-w-[1000px] px-6 py-10">
        <PageHeading
          title="Group discussions"
          actions={
            eligibility.data?.canOrganizeGD ? (
              <Link
                href="/gds/new"
                className="rounded-lg px-5 py-3 text-[13.5px] font-semibold"
                style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
              >
                Organize a GD
              </Link>
            ) : (
              <span className="text-xs text-muted-foreground">Resolve 100+ minutes to organize a GD</span>
            )
          }
        />

        {eligibility.isSuccess && !eligibility.data.canAttendGD && (
          <p className="mb-5 text-sm text-muted-foreground">
            Attend a GD once you&apos;ve listened for 50+ minutes.
          </p>
        )}

        {gds.isLoading && <p className="text-sm text-muted-foreground">Loading GDs…</p>}
        {gds.isError && <p className="text-sm text-muted-foreground">Couldn&apos;t load GDs.</p>}
        {gds.isSuccess && gds.data.length === 0 && <p className="text-sm text-muted-foreground">No upcoming GDs yet.</p>}

        <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2">
          {gds.data?.map((gd: Gd) => (
            <Link key={gd.id} href={`/gds/${gd.id}`}>
              <Card interactive className="p-5.5">
                <Pill tone={gd.status === "live" ? "live" : "gold"} className="mb-3">
                  {gd.status === "live" ? "Live now" : new Date(gd.scheduledAt).toLocaleDateString(intlLocale(), { month: "short", day: "numeric" })}
                </Pill>
                <h3 className="mb-2.5 text-[17px] font-semibold" translate="no">{gd.topic}</h3>
                <div className="mb-4 flex flex-wrap gap-3.5 text-xs text-muted-foreground">
                  <span>{gd.durationMins} min</span>
                  <span>{speakingCapMins(gd.durationMins)} min speaking cap each</span>
                  <span>Max 3 speakers</span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3.5">
                  <span className={gd.entryFeeCents === 0 ? "text-[13.5px] font-semibold text-muted-foreground" : "text-[13.5px] font-semibold text-[color:var(--green)]"}>
                    {formatFee(gd.entryFeeCents)}
                  </span>
                  <span className="rounded-lg px-4 py-2 text-[12.5px] font-semibold" style={{ background: "var(--violet)", color: "var(--ink-strong)" }}>
                    {gd.status === "live" ? "Join" : "View"}
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </PageTransition>
  );
}
