"use client";

import Link from "next/link";
import { Headphones } from "lucide-react";
import type { SimilarClipsQuery } from "@/lib/api-clips";
import { useSimilarClips } from "@/lib/queries/clips";
import { formatRupees } from "@/lib/money";
import { Card, SectionLabel } from "@/components/scoreboard/kit";

function formatLength(seconds: number | null) {
  if (!seconds) return "";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} min ${s ? `${s} s` : ""}`.trim() : `${s} s`;
}

// "Answered before": short clips from earlier sessions on the same doubt, same subject only.
// Shows nothing at all when there are none, so it never gets in the way.
export function AnsweredBefore({ query }: { query: SimilarClipsQuery | null }) {
  const clips = useSimilarClips(query);
  if (!clips.data || clips.data.length === 0) return null;
  return (
    <div className="my-6" data-testid="answered-before">
      <SectionLabel>Answered before</SectionLabel>
      <p className="mb-3 text-xs text-muted-foreground">
        Someone had this doubt already. Listen to how it was explained before you book a live session.
      </p>
      <div className="grid gap-3">
        {clips.data.map((clip) => (
          <Link key={clip.id} href={`/clips/${clip.id}`}>
            <Card className="flex items-start gap-3 p-4 transition-colors hover:border-[var(--violet)]">
              <Headphones className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--violet)" }} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold">{clip.title}</h4>
                  <span className="text-xs text-muted-foreground">
                    {formatLength(clip.durationSeconds)} · {clip.unlocked ? "Unlocked" : formatRupees(clip.priceCents)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{clip.summary}</p>
                {clip.helperName && (
                  <p className="mt-1.5 text-xs">
                    Explained by <span translate="no">{clip.helperName}</span>
                  </p>
                )}
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
