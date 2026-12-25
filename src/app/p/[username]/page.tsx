"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { getPublicProfile } from "@/lib/api-public";
import { Logo } from "@/components/Logo";
import { Card, SectionLabel, StatStrip } from "@/components/scoreboard/kit";
import { intlLocale } from "@/lib/i18n/intl-locale";

function speakingTime(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}

// A person's public communication record, opened without signing in. Only shown if they turned
// it on; the numbers come straight from Unblur, which is what makes them worth showing.
export default function PublicProfilePage() {
  const { username } = useParams<{ username: string }>();
  const profile = useQuery({ queryKey: ["public-profile", username], queryFn: () => getPublicProfile(username), retry: false });

  return (
    <main className="mx-auto min-h-screen max-w-[760px] px-5 pb-20 pt-8">
      <Link href="/" className="mb-10 flex items-center gap-2 text-[17px] font-bold" style={{ fontFamily: "var(--font-space-grotesk)" }}>
        <Logo size={16} />
        unblur
      </Link>

      {profile.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : profile.isError || !profile.data ? (
        <Card className="p-8 text-center">
          <h1 className="mb-2 text-lg font-semibold">This profile isn&apos;t public</h1>
          <p className="text-sm text-muted-foreground">The person may have turned their public page off, or the link is wrong.</p>
        </Card>
      ) : (
        <ProfileBody p={profile.data} />
      )}
    </main>
  );
}

function ProfileBody({ p }: { p: NonNullable<Awaited<ReturnType<typeof getPublicProfile>>> }) {
  const gd = p.gd;
  return (
    <>
      <div className="mb-8 flex items-center gap-4">
        {p.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- user uploads live on an origin next/image isn't configured for
          <img src={p.photoUrl} alt="" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-full text-xl font-bold" style={{ background: "var(--violet-dim)" }}>
            {(p.name ?? p.username).charAt(0).toUpperCase()}
          </span>
        )}
        <div>
          <h1 className="text-fluid-title" translate="no">{p.name ?? p.username}</h1>
          <p className="text-[13px] text-muted-foreground">
            <span translate="no">@{p.username}</span> · on Unblur since{" "}
            {new Date(p.memberSince).toLocaleDateString(intlLocale(), { month: "long", year: "numeric" })}
          </p>
        </div>
      </div>
      {p.bio && <p className="mb-8 max-w-[60ch] text-sm">{p.bio}</p>}

      <SectionLabel>Group discussions</SectionLabel>
      {gd ? (
        <StatStrip
          className="mb-9"
          stats={[
            { value: gd.points, label: "GD score" },
            { value: gd.discussions, label: "discussions" },
            { value: gd.topThreeFinishes, label: "top-3 finishes" },
            { value: speakingTime(gd.spokenSeconds), label: "speaking time" },
          ]}
        />
      ) : (
        <p className="mb-9 text-sm text-muted-foreground">Group discussion numbers can&apos;t be shown just now.</p>
      )}
      {gd && (gd.firstPlaces > 0 || gd.organised > 0) && (
        <p className="-mt-6 mb-9 text-xs text-muted-foreground">
          {gd.firstPlaces} first {gd.firstPlaces === 1 ? "place" : "places"} · organised {gd.organised}
        </p>
      )}

      <SectionLabel>Helping others</SectionLabel>
      <StatStrip
        className="mb-9"
        stats={[
          { value: p.helping.minutesResolved, label: "minutes spent resolving doubts" },
          { value: p.helping.ratingCount > 0 ? p.helping.avgRating.toFixed(1) : "—", label: "average rating" },
          { value: p.helping.ratingCount, label: "ratings" },
        ]}
      />

      {p.expertise.length > 0 && (
        <>
          <SectionLabel>Expertise</SectionLabel>
          <div className="mb-9 flex flex-wrap gap-2">
            {p.expertise.map((e) => (
              <span key={`${e.subject}-${e.level}`} className="rounded-full border border-border px-3 py-1 text-xs">
                {e.subject} · {e.level}
              </span>
            ))}
          </div>
        </>
      )}

      <Card className="flex items-start gap-3 p-4 text-xs text-muted-foreground">
        <BadgeCheck className="h-5 w-5 shrink-0" style={{ color: "var(--green)" }} />
        <span>
          Verified by Unblur. These numbers come from real sessions and group discussions on Unblur, not from the person.
          Generated {new Date(p.generatedAt).toLocaleString(intlLocale(), { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}.
        </span>
      </Card>
    </>
  );
}
