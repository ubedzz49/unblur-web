"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";

const PLACES = ["1st", "2nd", "3rd"];

// Tap people in the order you rank them: first tap is 1st place, and so on (up to three).
// Tapping someone again takes them off. Only the people who were in the discussion are listed.
export function GdBallot({
  candidates,
  renderName,
  submitting,
  onSubmit,
}: {
  candidates: string[];
  renderName: (userId: string) => React.ReactNode;
  submitting: boolean;
  onSubmit: (ranked: string[]) => void;
}) {
  const [ranked, setRanked] = useState<string[]>([]);
  const max = Math.min(3, candidates.length);

  function toggle(userId: string) {
    setRanked((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : current.length < max ? [...current, userId] : current,
    );
  }

  if (candidates.length === 0) {
    return <p className="text-sm text-muted-foreground">No one else took part, so there&apos;s no one to vote for.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Tap people in the order they spoke best. Pick up to {max}.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Speakers">
        {candidates.map((userId) => {
          const place = ranked.indexOf(userId);
          const picked = place >= 0;
          return (
            <button
              key={userId}
              type="button"
              aria-pressed={picked}
              onClick={() => toggle(userId)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors"
              style={{
                borderColor: picked ? "var(--accent)" : "var(--line)",
                background: picked ? "color-mix(in oklab, var(--accent) 16%, transparent)" : "transparent",
              }}
            >
              {picked && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{PLACES[place]}</span>
              )}
              <span translate="no">{renderName(userId)}</span>
            </button>
          );
        })}
      </div>
      <Button
        type="button"
        disabled={ranked.length === 0}
        status={submitting ? "loading" : "idle"}
        loadingLabel="Submitting…"
        onClick={() => onSubmit(ranked)}
      >
        <Check size={16} aria-hidden="true" />
        Submit vote
      </Button>
    </div>
  );
}
