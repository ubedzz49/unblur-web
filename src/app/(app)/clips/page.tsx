"use client";

import Link from "next/link";
import { PageTransition } from "@/components/ui/PageTransition";
import { Card, EmptyState, Pill } from "@/components/scoreboard/kit";
import { useMyClips } from "@/lib/queries/clips";
import { formatRupees } from "@/lib/money";

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "danger" }> = {
  processing: { label: "Being made", tone: "neutral" },
  published: { label: "Published", tone: "success" },
  failed: { label: "Couldn't be made", tone: "danger" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

// Clips from your own sessions, as the helper or as the learner who shared it.
export default function MyClipsPage() {
  const clips = useMyClips();
  return (
    <PageTransition>
      <section className="mx-auto max-w-[760px] px-5 py-10">
        <h1 className="text-fluid-title">Answer clips</h1>
        <p className="mb-7 max-w-[60ch] text-sm text-muted-foreground">
          Short audio of the moment a doubt was answered in one of your sessions. Learners with the same doubt can
          unlock a clip for {formatRupees(1000)}; the helper gets 70%.
        </p>
        {clips.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : !clips.data || clips.data.length === 0 ? (
          <EmptyState
            title="No clips yet"
            description="After a session, the learner can share it as an answer clip if the helper allows clips in their profile."
          />
        ) : (
          <div className="grid gap-3">
            {clips.data.map((clip) => {
              const status = STATUS[clip.status] ?? STATUS.processing;
              const earned = clip.role === "helper" ? (clip.unlockCount ?? 0) * Math.round(clip.priceCents * 0.7) : 0;
              return (
                <Link key={clip.id} href={`/clips/${clip.id}`}>
                  <Card className="p-4 transition-colors hover:border-[var(--violet)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">{clip.title ?? "Your session"}</h3>
                      <Pill tone={status.tone}>{status.label}</Pill>
                    </div>
                    {clip.summary && <p className="mt-1.5 text-xs text-muted-foreground">{clip.summary}</p>}
                    <p className="mt-2 text-xs text-muted-foreground">
                      {clip.role === "helper" ? "You explained this" : "You asked this"}
                      {clip.status === "published" && ((clip.unlockCount ?? 0) === 1 ? " · 1 unlock" : ` · ${clip.unlockCount ?? 0} unlocks`)}
                      {earned > 0 && ` · you earned ${formatRupees(earned)}`}
                    </p>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </PageTransition>
  );
}
