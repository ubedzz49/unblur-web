"use client";

import { formatScore } from "@/lib/score";
import { formatAvgRating } from "@/lib/format-rating";
import { useParams } from "next/navigation";
import { PageTransition } from "@/components/ui/PageTransition";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePublicUser } from "@/lib/queries/users";
import { useSeminars } from "@/lib/queries/seminars";
import { Card, ListRow, Pill, SectionLabel, StatStrip } from "@/components/scoreboard/kit";
import { intlLocale } from "@/lib/i18n/intl-locale";

function formatFee(cents: number): string {
  return cents === 0 ? "Free" : `₹${(cents / 100).toFixed(0)} entry`;
}

export default function ResolverProfilePage() {
  const { id } = useParams<{ id: string }>();
  const user = usePublicUser(id);
  // resolver-profile.html shows "upcoming seminars" for this host -- filter the
  // shared upcoming-seminars list down to ones this person is hosting, since there's
  // no per-host seminars endpoint
  const seminars = useSeminars(true);
  const hostedSeminars = (seminars.data ?? []).filter((s) => s.hostUserId === id);

  if (user.isLoading) {
    return (
      <PageTransition>
        <div className="mx-auto max-w-[760px] px-6 py-12">
          <Skeleton width={84} height={84} radius="50%" style={{ marginBottom: 24 }} />
          <Skeleton width="40%" height={20} style={{ marginBottom: 12 }} />
          <Skeleton width="80%" height={60} />
        </div>
      </PageTransition>
    );
  }

  if (user.isError || !user.data) {
    return (
      <PageTransition>
        <div className="mx-auto max-w-[760px] px-6 py-12">
          <p className="text-muted-foreground">Couldn&apos;t load this profile.</p>
        </div>
      </PageTransition>
    );
  }

  const { data } = user;
  const initials = (data.name ?? "?").trim().charAt(0).toUpperCase() || "?";

  return (
    <PageTransition>
      <div className="mx-auto max-w-[760px] px-6 py-12">
        <div className="mb-8 flex items-start gap-5.5">
          <span className="flex h-21 w-21 shrink-0 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary">
            {initials}
          </span>
          <div>
            <h1 className="mb-1.5 text-fluid-title">
              {data.name ?? "Unblur resolver"}
            </h1>
            {data.bio && <p className="max-w-[440px] text-[14.5px] text-muted-foreground" translate="no">{data.bio}</p>}
          </div>
        </div>

        <StatStrip
          className="mb-8"
          stats={[
            { value: formatAvgRating(data.stats), label: "average rating" },
            { value: data.stats.minutesResolved, label: "minutes resolved" },
            { value: data.stats.ratingCount, label: "sessions rated" },
            { value: formatScore(data.stats.gdPoints), label: "GD score" },
          ]}
        />

        {data.expertise.length > 0 && (
          <>
            <SectionLabel>Expertise</SectionLabel>
            <div className="mb-8 flex flex-wrap gap-2.5">
              {data.expertise.map((e) => (
                <Pill key={e.id} tone="outline" className="px-3.5 py-2 text-[13px]">
                  {e.expertiseTypeName}
                  {e.expertiseLevelName && e.expertiseLevelName.toLowerCase() !== "general" ? ` (${e.expertiseLevelName})` : ""}
                </Pill>
              ))}
            </div>
          </>
        )}

        {hostedSeminars.length > 0 && (
          <>
            <SectionLabel>Upcoming seminars</SectionLabel>
            <Card className="p-5">
              {hostedSeminars.map((seminar) => (
                <ListRow
                  key={seminar.id}
                  href={`/seminars/${seminar.id}`}
                  title={seminar.title}
                  meta={`${new Date(seminar.scheduledAt).toLocaleString(intlLocale())} · ${formatFee(seminar.entryFeeCents)}`}
                  trailing={
                    <span className="rounded-lg px-4 py-2 text-[12.5px] font-semibold" style={{ background: "var(--violet)", color: "var(--ink-strong)" }}>
                      Register
                    </span>
                  }
                />
              ))}
            </Card>
          </>
        )}
      </div>
    </PageTransition>
  );
}
