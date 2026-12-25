"use client";

import Link from "next/link";
import { useGdEligibility, useGds } from "@/lib/queries/gds";
import { PageTransition } from "@/components/ui/PageTransition";
import { Card, EmptyState, ListRow, PageHeading, Pill, SectionLabel } from "@/components/scoreboard/kit";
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

// finished in the last week, newest first, so people can get back to results and notes
const RECENT_MS = 7 * 24 * 3600_000;
function recentlyFinished<T extends { status: string; scheduledAt: string; durationMins: number }>(items: T[] | undefined): T[] {
  const now = Date.now();
  return (items ?? [])
    .filter((x) => x.status === "completed" && now - (new Date(x.scheduledAt).getTime() + x.durationMins * 60_000) < RECENT_MS)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())
    .slice(0, 6);
}

// voting stays open for a day after the GD ends
const VOTING_MS = 24 * 3600_000;
function votingOpen(gd: Gd): boolean {
  return Date.now() - (new Date(gd.scheduledAt).getTime() + gd.durationMins * 60_000) < VOTING_MS;
}

export default function GdsPage() {
  const gds = useGds(true);
  const allGds = useGds(false);
  const recent = recentlyFinished(allGds.data);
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
        {gds.isSuccess && gds.data.length === 0 && (
          <EmptyState
            title="No discussions coming up"
            description={
              eligibility.data?.canOrganizeGD
                ? "Start one: pick a topic and a time, and people can join until it begins."
                : "New group discussions show up here as soon as they're scheduled."
            }
          />
        )}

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

        {recent.length > 0 && (
          <div className="mt-10">
            <SectionLabel>Recently finished</SectionLabel>
            <Card className="p-5">
              {recent.map((gd, i) => {
                const open = votingOpen(gd);
                return (
                  <ListRow
                    key={gd.id}
                    href={`/gds/${gd.id}`}
                    bordered={i < recent.length - 1}
                    title={<span translate="no">{gd.topic}</span>}
                    meta={new Date(gd.scheduledAt).toLocaleDateString(intlLocale(), { month: "short", day: "numeric" })}
                    trailing={<Pill tone={open ? "gold" : "outline"}>{open ? "Voting open" : "Results"}</Pill>}
                  />
                );
              })}
            </Card>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
