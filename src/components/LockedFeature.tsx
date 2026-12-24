"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Card, ProgressMeter } from "@/components/scoreboard/kit";
import { PageTransition } from "@/components/ui/PageTransition";

export interface Requirement {
  label: string;
  have: number;
  need: number;
}

// Shown instead of a form someone isn't eligible for yet. Instead of a dead end it shows how
// close they are and the one thing that gets them there.
export function LockedFeature({
  title,
  intro,
  requirements,
}: {
  title: string;
  intro: string;
  requirements: Requirement[];
}) {
  return (
    <PageTransition>
      <div className="mx-auto max-w-xl space-y-6 py-8">
        <h1 className="text-fluid-title">{title}</h1>
        <Card className="space-y-5 p-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)]">
              <Lock size={16} aria-hidden="true" />
            </span>
            <p className="text-sm text-muted-foreground">{intro}</p>
          </div>
          {requirements.map((r) => (
            <div key={r.label} className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span>{r.label}</span>
                <span className="num text-muted-foreground">
                  {r.have} / {r.need}
                </span>
              </div>
              <ProgressMeter value={Math.min(100, (r.have / r.need) * 100)} max={100} tone={r.have >= r.need ? "success" : "gold"} />
            </div>
          ))}
          <p className="text-sm text-muted-foreground">
            The way there is helping people: every minute you spend resolving someone&apos;s doubt counts.
          </p>
          <Link
            href="/feed"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Find doubts you can help with
          </Link>
        </Card>
      </div>
    </PageTransition>
  );
}
