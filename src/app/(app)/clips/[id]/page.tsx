"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PageTransition } from "@/components/ui/PageTransition";
import { Button, type ButtonStatus } from "@/components/ui/Button";
import { Card, EmptyState, Pill } from "@/components/scoreboard/kit";
import { useToast } from "@/components/ui/Toast";
import { ClipPlayer } from "@/components/ClipPlayer";
import { useClip, useUnlockClip, useWithdrawClip } from "@/lib/queries/clips";
import { useConfirmPayment } from "@/lib/queries/payments";
import { formatRupees } from "@/lib/money";

export default function ClipPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const clip = useClip(id);
  const unlock = useUnlockClip();
  const confirmPayment = useConfirmPayment();
  const withdraw = useWithdrawClip();
  const [payStatus, setPayStatus] = useState<ButtonStatus>("idle");

  async function handleUnlock() {
    if (!clip.data || payStatus === "loading") return;
    setPayStatus("loading");
    try {
      const result = await unlock.mutateAsync(clip.data.id);
      if ("paymentId" in result) {
        const payment = await confirmPayment.mutateAsync(result.paymentId);
        if (payment.status !== "completed") throw new Error("Payment didn't go through (sandbox) — try again.");
      }
      await queryClient.invalidateQueries({ queryKey: ["clip", id] });
      setPayStatus("success");
      showToast("Clip unlocked");
    } catch (err) {
      setPayStatus("idle");
      showToast(err instanceof Error ? err.message : "Couldn't unlock that clip — try again.", "error");
    }
  }

  async function handleWithdraw() {
    if (!clip.data || !window.confirm("Take this clip down? Nobody new will be able to find or unlock it.")) return;
    try {
      await withdraw.mutateAsync(clip.data.id);
      showToast("Clip withdrawn");
      router.push("/clips");
    } catch {
      showToast("Couldn't withdraw that clip — try again.", "error");
    }
  }

  if (clip.isLoading) return <p className="px-5 py-10 text-sm text-muted-foreground">Loading…</p>;
  if (clip.isError || !clip.data) {
    return (
      <section className="mx-auto max-w-[640px] px-5 py-10">
        <EmptyState title="This clip isn't available" description="It may have been withdrawn by the people in the session." />
      </section>
    );
  }

  const c = clip.data;
  const minutes = c.durationSeconds ? Math.max(1, Math.round(c.durationSeconds / 60)) : null;
  return (
    <PageTransition>
      <section className="mx-auto max-w-[640px] px-5 pb-24 pt-12">
        <Pill tone={c.status === "published" ? "success" : "neutral"} className="mb-5">
          Answer clip{minutes ? ` · about ${minutes} min` : ""}
        </Pill>
        <h1 className="mb-3 text-fluid-title">{c.title ?? "Your session is being turned into a clip"}</h1>
        {c.summary && <p className="mb-6 text-[14.5px] text-muted-foreground">{c.summary}</p>}
        {c.helperName && (
          <p className="mb-6 text-sm">
            Explained by <span translate="no">{c.helperName}</span>, in a real Unblur session
          </p>
        )}

        <Card className="mb-5 p-5">
          {c.status === "processing" ? (
            <p className="text-sm text-muted-foreground">We&apos;re picking the moment the doubt was answered. This takes a few minutes.</p>
          ) : c.status === "failed" ? (
            <p className="text-sm text-muted-foreground">We couldn&apos;t make a clip from this session. {c.failureReason}</p>
          ) : c.unlocked ? (
            <ClipPlayer clipId={c.id} hasBoard={c.hasBoard} />
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                Unlock to listen. {formatRupees(Math.round(c.priceCents * 0.7))} of it goes to the person who explained it.
                This is a sandbox payment, no real money moves.
              </p>
              <Button type="button" status={payStatus === "loading" ? "loading" : "idle"} loadingLabel="Unlocking…" onClick={handleUnlock}>
                {`Unlock for ${formatRupees(c.priceCents)}`}
              </Button>
            </>
          )}
        </Card>

        {c.role && c.status !== "withdrawn" && (
          <Button type="button" variant="secondary" onClick={handleWithdraw}>
            Withdraw this clip
          </Button>
        )}
      </section>
    </PageTransition>
  );
}
