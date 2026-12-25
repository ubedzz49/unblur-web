"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMe, usePublicUser } from "@/lib/queries/users";
import { formatSessionTime } from "@/lib/format-session-time";
import { useRegisterForSeminar, useSeminar, useSeminarJoinUrl } from "@/lib/queries/seminars";
import { Button } from "@/components/ui/Button";
import { PageTransition } from "@/components/ui/PageTransition";
import { useToast } from "@/components/ui/Toast";
import { Card, Pill, LiveDot, StatTile } from "@/components/scoreboard/kit";
import { RegisterPanel } from "@/components/scoreboard/register-panel";
import { VideoCallEmbed } from "@/components/VideoCallEmbed";
import { confirmPayment } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { eventStatusLabel } from "@/lib/event-status";

// mirrors the tone mapping on the seminars list / GD detail pages so status reads
// consistently everywhere it shows up
function toneForStatus(status: string): "live" | "danger" | "outline" {
  if (status === "live") return "live";
  if (status === "cancelled") return "danger";
  return "outline";
}

function formatFee(cents: number): string {
  return cents === 0 ? "Free" : `₹${(cents / 100).toFixed(0)}`;
}

export default function SeminarDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const toast = useToast();
  const me = useMe();
  const seminar = useSeminar(id);
  const host = usePublicUser(seminar.data?.hostUserId);
  const register = useRegisterForSeminar(id);
  const joinUrl = useSeminarJoinUrl(id);
  const [activeJoinUrl, setActiveJoinUrl] = useState<string | null>(null);

  if (seminar.isLoading) return <p className="py-8 text-sm text-muted-foreground">Loading…</p>;
  if (seminar.isError || !seminar.data) return <p className="py-8 text-sm text-destructive">Couldn&apos;t load this seminar.</p>;

  const isHost = me.data?.id === seminar.data.hostUserId;
  const registered = register.isSuccess || Boolean(seminar.data.viewerRegistered);

  async function handleRegister() {
    try {
      const registration = await register.mutateAsync();
      if (registration.paymentId && token) {
        await confirmPayment(token, registration.paymentId);
        toast.showToast("Registered and paid (sandbox)", "success");
      } else {
        toast.showToast("Registered", "success");
      }
    } catch (err) {
      toast.showToast(err instanceof Error ? err.message : "Couldn't register", "error");
    }
  }

  async function handleGetJoinUrl() {
    // always ask the server: it checks registration, creates the room the first time, and
    // returns a link minted for this user (the stored room link is never sent to the browser)
    try {
      const result = await joinUrl.mutateAsync();
      setActiveJoinUrl(result.joinUrl);
    } catch (err) {
      toast.showToast(err instanceof Error ? err.message : "Couldn't get the join link", "error");
    }
  }

  return (
    <PageTransition>
      <div className="space-y-5 py-8">
        <div>
          <Pill tone={toneForStatus(seminar.data.status)}>
            {seminar.data.status === "live" && <LiveDot />}
            {eventStatusLabel(seminar.data.status)}
          </Pill>
          <h1 className="mt-2 text-pretty text-2xl font-semibold leading-tight" translate="no">{seminar.data.title}</h1>
        </div>

        {seminar.data.description && (
          <Card className="p-4">
            <p className="text-sm leading-relaxed text-muted-foreground" translate="no">{seminar.data.description}</p>
          </Card>
        )}

        <p className="num text-sm text-muted-foreground">
          {formatSessionTime(seminar.data.scheduledAt)}
          {host.data && <> · hosted by {isHost ? "you" : (host.data.name ?? host.data.username)}</>}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <StatTile label="Entry fee" value={formatFee(seminar.data.entryFeeCents)} accent={seminar.data.entryFeeCents > 0} />
          <StatTile label="Duration" value={seminar.data.durationMins} sub="minutes" />
        </div>

        {isHost && (seminar.data.status === "scheduled" || seminar.data.status === "live") && (
          <Card className="p-4">
            <Button
              variant="secondary"
              onClick={handleGetJoinUrl}
              status={joinUrl.isPending ? "loading" : "idle"}
              loadingLabel="Getting link…"
            >
              {seminar.data.hasRoom ? "Join meeting" : "Get join link"}
            </Button>
          </Card>
        )}

        {/* registrants keep this while the seminar is live: it holds their "Join meeting" button */}
        {!isHost && (seminar.data.status === "scheduled" || (seminar.data.status === "live" && registered)) && (
          <RegisterPanel
            fee={seminar.data.entryFeeCents / 100}
            cta={seminar.data.entryFeeCents > 0 ? "Register and pay (sandbox)" : "Register"}
            payeeNote="90% goes to the host, 10% to the platform. Sandbox payment — no real charge."
            status={registered ? "joined" : register.isPending ? "paying" : "idle"}
            onPay={handleRegister}
            hasRoom={seminar.data.hasRoom}
            onGetJoinUrl={handleGetJoinUrl}
          />
        )}

        {!isHost && !registered && seminar.data.status === "live" && (
          <Card className="p-4">
            <p className="text-sm font-semibold">This seminar has already started</p>
            <p className="mt-1 text-sm text-muted-foreground">Registration closes at the start time. Look out for the next one.</p>
          </Card>
        )}

        {seminar.data.status === "completed" && (
          <Card className="p-4">
            <p className="text-sm font-semibold">This seminar has ended</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {isHost || registered
                ? "If you have AI notes on, your summary will show up in AI notes shortly."
                : "Look out for the next one."}
            </p>
            {(isHost || registered) && (
              <Link href="/ai-notes" className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">
                Go to AI notes
              </Link>
            )}
          </Card>
        )}

        {activeJoinUrl && (
          <VideoCallEmbed joinUrl={activeJoinUrl} onLeave={() => setActiveJoinUrl(null)} />
        )}
      </div>
    </PageTransition>
  );
}
