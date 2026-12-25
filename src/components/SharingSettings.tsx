"use client";

import { useState } from "react";
import Link from "next/link";
import type { UserProfile } from "@/lib/api";
import { ApiError } from "@/lib/api";
import { useUpdateProfile } from "@/lib/queries/users";
import { useToast } from "@/components/ui/Toast";
import { Card } from "@/components/scoreboard/kit";
import { Switch } from "@/components/ui/Switch";

// Opt-in sharing: answer clips from your sessions, and a public profile page. Both off by default.
export function SharingSettings({ me }: { me: UserProfile }) {
  const update = useUpdateProfile();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const isUnder13 = me.ageGroup === "under13";
  const publicUrl = typeof window === "undefined" ? `/p/${me.username}` : `${window.location.origin}/p/${me.username}`;

  async function toggle(field: "answerClipsEnabled" | "publicProfileEnabled") {
    try {
      await update.mutateAsync({ [field]: !me[field] });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Couldn't update that — try again.", "error");
    }
  }

  async function copyLink() {
    await navigator.clipboard?.writeText(publicUrl).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card className="mb-9 p-1.5">
      <Row
        title="Allow answer clips from my sessions"
        desc={
          isUnder13
            ? "Not available for under-13 accounts."
            : "When a learner also agrees, the moment you answered their doubt becomes a short clip: the audio, and the whiteboard if you used it. Others with the same doubt can unlock it, and you earn 70% of every unlock."
        }
      >
        <Switch label="Answer clips" checked={Boolean(me.answerClipsEnabled)} disabled={isUnder13 || update.isPending} onChange={() => toggle("answerClipsEnabled")} />
      </Row>
      <Row
        title="Public profile"
        desc={
          isUnder13
            ? "Not available for under-13 accounts."
            : "A page anyone can open, with your GD record and how you help others, verified by Unblur. Good for a CV or an application."
        }
        last
      >
        <Switch label="Public profile" checked={Boolean(me.publicProfileEnabled)} disabled={isUnder13 || update.isPending} onChange={() => toggle("publicProfileEnabled")} />
      </Row>
      {me.publicProfileEnabled && (
        <div className="flex flex-wrap items-center gap-3 px-4 pb-4 text-[13px]">
          <Link href={`/p/${me.username}`} className="font-semibold text-primary" translate="no">
            {publicUrl.replace(/^https?:\/\//, "")}
          </Link>
          <button type="button" onClick={copyLink} className="rounded-lg border border-border px-3 py-1.5 text-xs">
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      )}
    </Card>
  );
}

function Row({ title, desc, children, last }: { title: string; desc: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 px-4 py-4 ${last ? "" : "border-b border-border"}`}>
      <div>
        <h4 className="mb-1 text-sm font-semibold">{title}</h4>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      {children}
    </div>
  );
}
