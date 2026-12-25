"use client";

import { formatAvgRating } from "@/lib/format-rating";
import Link from "next/link";
import { useState } from "react";
import { useSeminarEligibility, useSeminars } from "@/lib/queries/seminars";
import { useMyStats } from "@/lib/queries/users";
import { usePublicUser } from "@/lib/queries/users";
import { PageTransition } from "@/components/ui/PageTransition";
import { Card, EmptyState, ListRow, LiveDot, PageHeading, Pill, SectionLabel } from "@/components/scoreboard/kit";
import type { Seminar } from "@/lib/api";
import { intlLocale } from "@/lib/i18n/intl-locale";

function formatFee(cents: number): string {
  return cents === 0 ? "Free to join" : `₹${(cents / 100).toFixed(0)} entry`;
}

function HostRow({ hostUserId }: { hostUserId: string }) {
  const host = usePublicUser(hostUserId);
  return (
    <div className="mb-3.5 flex items-center gap-2.5">
      <span className="h-6.5 w-6.5 shrink-0 rounded-full" style={{ background: "var(--violet-dim)" }} />
      <span className="text-[12.5px]" style={{ color: "var(--dim)" }}>
        {host.data?.name ?? "Resolver"}
        {host.data && host.data.stats.ratingCount > 0 ? `, ${formatAvgRating(host.data.stats)} average rating` : ""}
      </span>
    </div>
  );
}

function EligibilityModal({ onClose }: { onClose: () => void }) {
  const stats = useMyStats();
  const minutesResolved = stats.data?.minutesResolved ?? 0;
  const avgRating = stats.data?.avgRating ?? 0;
  const minutesMet = minutesResolved >= 300;
  const ratingMet = avgRating >= 3.5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5" role="dialog" aria-modal="true">
      <div className="w-full max-w-[380px] rounded-[18px] border p-7" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
        <h3 className="mb-2.5 text-[19px] font-semibold" style={{ fontFamily: "var(--font-heading)" }}>Almost there</h3>
        <p className="mb-5 text-[13.5px]" style={{ color: "var(--dim)" }}>Hosting a seminar needs both of these, not just one.</p>

        <div className="mb-4">
          <div className="mb-1.5 flex justify-between text-[13px]">
            <span>Minutes resolved</span>
            <span style={{ color: minutesMet ? "var(--green)" : "var(--paper)" }}>{minutesResolved} / 300</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(100, (minutesResolved / 300) * 100)}%`, background: minutesMet ? "var(--green)" : "var(--violet)" }}
            />
          </div>
        </div>

        <div className="mb-6">
          <div className="mb-1.5 flex justify-between text-[13px]">
            <span>Average rating</span>
            <span style={{ color: ratingMet ? "var(--green)" : "var(--paper)" }}>
              {avgRating.toFixed(1)} / 3.5{ratingMet ? ", met" : ""}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(100, (avgRating / 3.5) * 100)}%`, background: ratingMet ? "var(--green)" : "var(--violet)" }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-lg border py-3 text-[13.5px]"
          style={{ borderColor: "var(--line)", color: "var(--paper)" }}
        >
          Keep resolving doubts
        </button>
      </div>
    </div>
  );
}

// finished in the last week, newest first, so people can get back to them and their notes
const RECENT_MS = 7 * 24 * 3600_000;
function recentlyFinished(items: Seminar[] | undefined): Seminar[] {
  const now = Date.now();
  return (items ?? [])
    .filter((x) => x.status === "completed" && now - (new Date(x.scheduledAt).getTime() + x.durationMins * 60_000) < RECENT_MS)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())
    .slice(0, 6);
}

export default function SeminarsPage() {
  const seminars = useSeminars(true);
  const allSeminars = useSeminars(false);
  const recent = recentlyFinished(allSeminars.data);
  const eligibility = useSeminarEligibility();
  const [showEligibility, setShowEligibility] = useState(false);

  function handleHostClick(e: React.MouseEvent) {
    if (!eligibility.data?.canHostSeminar) {
      e.preventDefault();
      setShowEligibility(true);
    }
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-[1000px] px-6 py-10">
        <PageHeading
          title="Seminars"
          actions={
            <Link
              href="/seminars/new"
              onClick={handleHostClick}
              className="rounded-lg px-5 py-3 text-[13.5px] font-semibold"
              style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
            >
              Host a seminar
            </Link>
          }
        />

        {seminars.isLoading && <p className="text-sm text-muted-foreground">Loading seminars…</p>}
        {seminars.isError && <p className="text-sm text-muted-foreground">Couldn&apos;t load seminars.</p>}
        {seminars.isSuccess && seminars.data.length === 0 && (
          <EmptyState
            title="No seminars coming up"
            description="Experienced helpers run live classes here. New ones show up as soon as they're scheduled."
          />
        )}

        <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2">
          {seminars.data?.map((seminar: Seminar) => (
            <Link key={seminar.id} href={`/seminars/${seminar.id}`}>
              <Card interactive className="p-5.5">
                <Pill tone={seminar.status === "live" ? "live" : "gold"} className="mb-3">
                  {seminar.status === "live" && <LiveDot />}
                  {seminar.status === "live"
                    ? "Live now"
                    : new Date(seminar.scheduledAt).toLocaleDateString(intlLocale(), { month: "short", day: "numeric" })}
                </Pill>
                <h3 className="mb-2 text-[17px] font-semibold" translate="no">{seminar.title}</h3>
                <HostRow hostUserId={seminar.hostUserId} />
                {seminar.description && (
                  <p className="mb-4 text-[13.5px] text-muted-foreground" translate="no">{seminar.description}</p>
                )}
                <div className="flex items-center justify-between border-t border-border pt-3.5">
                  <span className={seminar.entryFeeCents === 0 ? "text-[13.5px] font-semibold text-muted-foreground" : "text-[13.5px] font-semibold text-[color:var(--green)]"}>
                    {formatFee(seminar.entryFeeCents)}
                  </span>
                  <span className="rounded-lg px-4 py-2 text-[12.5px] font-semibold" style={{ background: "var(--violet)", color: "var(--ink-strong)" }}>
                    {seminar.status === "live" ? "View" : "Register"}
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
              {recent.map((seminar, i) => (
                <ListRow
                  key={seminar.id}
                  href={`/seminars/${seminar.id}`}
                  bordered={i < recent.length - 1}
                  title={<span translate="no">{seminar.title}</span>}
                  meta={new Date(seminar.scheduledAt).toLocaleDateString(intlLocale(), { month: "short", day: "numeric" })}
                  trailing={<Pill tone="outline">Ended</Pill>}
                />
              ))}
            </Card>
          </div>
        )}
      </div>

      {showEligibility && <EligibilityModal onClose={() => setShowEligibility(false)} />}
    </PageTransition>
  );
}
