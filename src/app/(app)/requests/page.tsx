"use client";

import { formatPrice } from "@/lib/money";
import { sessionsRecorded } from "@/lib/recording";
import Link from "next/link";
import { useState } from "react";
import { PageTransition } from "@/components/ui/PageTransition";
import { Card, EmptyState, PageHeading, Pill, Tabs } from "@/components/scoreboard/kit";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";
import { useMe, usePublicUser } from "@/lib/queries/users";
import { useDoubt, useMyDoubts } from "@/lib/queries/doubts";
import {
  useCancelBooking,
  useCompleteBooking,
  useHasPendingRequests,
  useMyBookings,
  useResolutionRequests,
  useResolutionRequestsForDoubt,
  useSubmitRating,
} from "@/lib/queries/resolution";
import { RequesterRow } from "@/components/DoubtRequestsModal";
import { ApiError, Booking, BookingStatus, Doubt, ResolutionRequest, ResolutionRequestStatus } from "@/lib/api";
import { relativeTime } from "@/lib/relative-time";
import { isMeetingWindowOver } from "@/lib/meeting-window";
import { useNow } from "@/lib/use-now";
import { useComplaint, useFileComplaint } from "@/lib/queries/complaints";
import { useMyAiNotes } from "@/lib/queries/ai-notes";
import { useShareSessionAsClip } from "@/lib/queries/clips";
import { ShareClipOption } from "@/components/ShareClipOption";
import { VideoCallEmbed } from "@/components/VideoCallEmbed";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { humanStatus } from "@/lib/event-status";

type Tab = "forMyDoubts" | "sentByMe" | "bookings";

const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  scheduled: "Scheduled",
  completed: "Completed",
  cancelled: "Cancelled",
  missed: "Missed, refunded",
};

const BOOKING_STATUS_TONE: Record<BookingStatus, "outline" | "gold" | "danger"> = {
  scheduled: "outline",
  completed: "gold",
  cancelled: "danger",
  missed: "danger",
};

const REQUEST_STATUS_TONE: Record<ResolutionRequestStatus, "outline" | "gold" | "danger"> = {
  pending: "outline",
  accepted: "gold",
  rejected: "danger",
};

const formatAmount = formatPrice;

function formatTime(date: Date): string {
  return date.toLocaleTimeString(intlLocale(), { hour: "numeric", minute: "2-digit" });
}

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleString(intlLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function IncomingRequestsForDoubt({ doubt }: { doubt: Doubt }) {
  const requests = useResolutionRequestsForDoubt(doubt.id);

  const pending = (requests.data ?? []).filter((r) => r.status === "pending");
  if (requests.isLoading) return <Skeleton height={60} style={{ marginBottom: 12 }} />;
  if (requests.isError || pending.length === 0) return null;

  return (
    <>
      {pending.map((request) => (
        <Card key={request.id} className="mb-3 p-4">
          <h3 className="mb-3 text-[15px] font-extrabold" translate="no">{doubt.title}</h3>
          <RequesterRow request={request} />
        </Card>
      ))}
    </>
  );
}

function SentRequestRow({ request }: { request: ResolutionRequest }) {
  return (
    <Card className="mb-3 p-4">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="num text-sm font-extrabold">
          {request.durationMins} min · {formatAmount(request.amountCents, request.paymentMethod)}
        </span>
        <Pill tone={REQUEST_STATUS_TONE[request.status]}>{humanStatus(request.status)}</Pill>
      </div>
      <p className="text-sm text-muted-foreground">Sent {relativeTime(request.createdAt)}</p>
    </Card>
  );
}

// poster rates 1-5 stars after a session completes. the booking carries the poster's existing
// rating (viewerRating), so a rated session shows that instead of the form; a 409 (rated from
// another tab since the list loaded) is still handled as its own case.
function RatingPrompt({ bookingId, existingRating, helperName }: { bookingId: string; existingRating?: number | null; helperName: string }) {
  const { showToast } = useToast();
  const submitRating = useSubmitRating();
  const shareClip = useShareSessionAsClip();
  const [shareAsClip, setShareAsClip] = useState(false);
  const [rating, setRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState("");
  const [outcome, setOutcome] = useState<"pending" | "rated" | "already-rated">("pending");

  async function handleSubmit() {
    if (rating < 1 || rating > 5) return;
    try {
      await submitRating.mutateAsync({ bookingId, rating, feedbackText: feedbackText || undefined });
      setOutcome("rated");
      showToast("Thanks for rating this session");
      if (shareAsClip) {
        // separate from the rating: if sharing is refused, the rating still stands
        try {
          await shareClip.mutateAsync(bookingId);
          showToast("Thanks for sharing. We'll let you know when the clip is ready.");
        } catch (err) {
          showToast(err instanceof ApiError ? err.message : "Couldn't share this session as a clip.", "error");
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setOutcome("already-rated");
        showToast("You've already rated this session");
      } else {
        showToast(err instanceof Error ? err.message : "Couldn't submit that rating — try again.", "error");
      }
    }
  }

  if (existingRating) {
    return <p className="mt-2.5 text-sm font-bold">You rated this session {existingRating}★</p>;
  }
  if (outcome === "rated") {
    return <p className="mt-2.5 font-bold">You rated this session {rating}★</p>;
  }
  if (outcome === "already-rated") {
    return <p className="mt-2.5 text-sm text-muted-foreground">You&apos;ve already rated this session.</p>;
  }

  return (
    <div className="mt-2.5 border-t border-border pt-2.5">
      <p className="mb-1.5 text-[13px] font-bold">Rate this session</p>
      <div role="group" aria-label="Rating" className="mb-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={rating >= n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            onClick={() => setRating(n)}
            className={cn(
              "min-h-11 min-w-11 p-1 text-xl leading-none",
              rating >= n ? "text-primary" : "text-muted-foreground",
            )}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        aria-label="Feedback (optional)"
        placeholder="Feedback (optional)"
        value={feedbackText}
        onChange={(e) => setFeedbackText(e.target.value)}
        rows={2}
        className="mb-2 w-full rounded-xl border border-border bg-card p-2 text-base text-foreground"
      />
      <ShareClipOption helperName={helperName} checked={shareAsClip} onChange={setShareAsClip} />
      <Button
        type="button"
        style={{ width: "auto" }}
        disabled={rating < 1 || rating > 5 || submitRating.isPending}
        onClick={handleSubmit}
      >
        Submit rating
      </Button>
    </div>
  );
}

// poster-only: the payout for a completed session is held for 30 minutes so this stays
// available as a real action, not just a notice, for that whole window. Filing is idempotent
// server-side (re-filing shows the existing complaint), so this just always checks first.
function ComplaintPrompt({ bookingId }: { bookingId: string }) {
  const { showToast } = useToast();
  const complaint = useComplaint(bookingId);
  const fileComplaint = useFileComplaint();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  async function handleSubmit() {
    if (reason.trim().length === 0) return;
    try {
      await fileComplaint.mutateAsync({ bookingId, reason: reason.trim() });
      setOpen(false);
      showToast("Issue reported — the payout stays held until it's reviewed.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't report that issue — try again.", "error");
    }
  }

  if (complaint.isLoading) return null;

  if (complaint.data) {
    const statusText =
      complaint.data.status === "open"
        ? "Reported — under review"
        : complaint.data.outcome === "upheld"
          ? "Reported — payout withheld"
          : "Reported — no issue found, payout released";
    return <p className="mt-2.5 text-sm text-muted-foreground">{statusText}</p>;
  }

  if (!open) {
    return (
      <div className="mt-2.5 border-t border-border pt-2.5">
        <Button type="button" variant="secondary" style={{ width: "auto" }} onClick={() => setOpen(true)}>
          Report an issue
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-2.5 border-t border-border pt-2.5">
      <p className="mb-1.5 text-[13px] font-bold">What went wrong?</p>
      <textarea
        aria-label="Issue description"
        placeholder="Describe the issue with this session"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        className="mb-2 w-full rounded-xl border border-border bg-card p-2 text-base text-foreground"
      />
      <div className="flex gap-2">
        <Button
          type="button"
          style={{ width: "auto" }}
          disabled={reason.trim().length === 0 || fileComplaint.isPending}
          onClick={handleSubmit}
        >
          Submit report
        </Button>
        <Button type="button" variant="secondary" style={{ width: "auto" }} onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function BookingRow({ booking, role }: { booking: Booking; role: "poster" | "resolver" }) {
  const { showToast } = useToast();
  const completeBooking = useCompleteBooking();
  const cancelBooking = useCancelBooking();
  const [busy, setBusy] = useState(false);
  const [inCall, setInCall] = useState(false);

  const doubt = useDoubt(booking.doubtId);
  const counterpart = usePublicUser(role === "poster" ? booking.resolverUserId : booking.posterUserId);

  const canAct = booking.status === "scheduled";
  const meetingEnded = isMeetingWindowOver(booking.slotAt, booking.durationMins);
  const now = useNow(15_000);
  // Complete opens once 90% of the session has passed (the server enforces the same rule), and
  // Cancel closes once it has started, so a session can't be taken and then refunded
  const completableAt = booking.completableAt ? new Date(booking.completableAt) : null;
  const canComplete = !completableAt || now >= completableAt.getTime();
  const started = now >= new Date(booking.slotAt).getTime();

  // filtered client-side -- the list is small (one row per session with the toggle on), not
  // worth a per-booking backend lookup
  const aiNotes = useMyAiNotes();
  const aiNotesDelivery = aiNotes.data?.find(
    (d) => d.referenceType === "booking" && d.referenceId === booking.id,
  );

  async function handleComplete() {
    setBusy(true);
    try {
      await completeBooking.mutateAsync(booking.id);
      showToast("Booking marked complete");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't complete that booking — try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    setBusy(true);
    try {
      await cancelBooking.mutateAsync(booking.id);
      showToast("Booking cancelled");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't cancel that booking — try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mb-3 p-4">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-sm font-extrabold">{formatSlot(booking.slotAt)}</span>
        <Pill tone={BOOKING_STATUS_TONE[booking.status]}>{BOOKING_STATUS_LABEL[booking.status]}</Pill>
      </div>
      {doubt.data && <p className="mb-1 text-[15px] font-semibold" translate="no">{doubt.data.title}</p>}
      <p className="num mb-2.5 text-sm text-muted-foreground">
        {booking.durationMins} min · {formatAmount(booking.amountCents, booking.paymentMethod)} ·{" "}
        {role === "poster" ? `with ${counterpart.data?.name ?? "…"}` : `asked by ${counterpart.data?.name ?? "…"}`}
      </p>

      <div className="flex flex-wrap gap-2">
        {booking.status === "scheduled" && role === "poster" && (
          <Link href={`/bookings/${booking.id}/payment`}>
            <Button type="button" variant="secondary" style={{ width: "auto" }}>
              View payment
            </Button>
          </Link>
        )}
        {booking.status === "scheduled" &&
          (meetingEnded ? (
            <Button type="button" style={{ width: "auto" }} disabled title="This meeting has ended">
              Meeting ended
            </Button>
          ) : booking.joinUrl && role === "poster" ? (
            <Link href={`/bookings/${booking.id}/payment`}>
              <Button type="button" style={{ width: "auto" }}>
                Join meeting
              </Button>
            </Link>
          ) : booking.joinUrl ? (
            // the payment page belongs to the poster, so the resolver joins right here
            <Button type="button" style={{ width: "auto" }} onClick={() => setInCall((v) => !v)}>
              {inCall ? "Hide call" : "Join meeting"}
            </Button>
          ) : (
            <Button type="button" style={{ width: "auto" }} disabled title="Meeting link isn't ready yet">
              Join meeting (pending)
            </Button>
          ))}
        {canAct && (
          <>
            <Button
              type="button"
              style={{ width: "auto" }}
              disabled={busy || !canComplete}
              title={canComplete ? undefined : "You can mark the session complete once 90% of its time has passed"}
              onClick={handleComplete}
            >
              {canComplete || !completableAt ? "Complete" : `Complete from ${formatTime(completableAt)}`}
            </Button>
            {!started && (
              <Button type="button" variant="secondary" style={{ width: "auto" }} disabled={busy} onClick={handleCancel}>
                Cancel
              </Button>
            )}
          </>
        )}
      </div>

      {inCall && booking.status === "scheduled" && !meetingEnded && booking.joinUrl && (
        <div className="mt-3">
          <VideoCallEmbed joinUrl={booking.joinUrl} onLeave={() => setInCall(false)} />
        </div>
      )}

      {booking.status === "scheduled" && !meetingEnded && booking.joinUrl && sessionsRecorded() && (
        <p className="mt-2 text-xs text-muted-foreground">
          This session is recorded for quality and safety. The recording is kept for an hour after
          the session ends (longer if you report a problem), then deleted.
        </p>
      )}

      {booking.status === "missed" && (
        <p className="mt-2.5 text-xs text-muted-foreground">
          {role === "poster"
            ? "Your resolver missed most of this session, so you've been refunded in full."
            : "You attended less than 90% of this session, so the poster was refunded and there's no payout."}
        </p>
      )}

      {booking.status === "completed" && role === "resolver" && (
        <p className="mt-2.5 text-xs text-muted-foreground">
          Your payout is held for up to 30 minutes after the session, then released automatically
          unless the poster reports an issue.
        </p>
      )}

      {booking.status === "completed" && aiNotesDelivery && (
        <div className="mt-2.5">
          <Link href={`/ai-notes/${aiNotesDelivery.id}`}>
            <Button type="button" variant="secondary" style={{ width: "auto" }}>
              View AI notes
            </Button>
          </Link>
        </div>
      )}

      {booking.status === "completed" && role === "poster" && (
        <>
          <RatingPrompt bookingId={booking.id} existingRating={booking.viewerRating} helperName={counterpart.data?.name ?? "your helper"} />
          <ComplaintPrompt bookingId={booking.id} />
        </>
      )}
    </Card>
  );
}

export default function RequestsPage() {
  const [tab, setTab] = useState<Tab>("forMyDoubts");
  const me = useMe();
  const myDoubts = useMyDoubts(me.data?.id);
  const hasPendingRequests = useHasPendingRequests((myDoubts.data ?? []).map((d) => d.id));
  const sentRequests = useResolutionRequests({ resolverUserId: me.data?.id });
  const posterBookings = useMyBookings("poster");
  const resolverBookings = useMyBookings("resolver");

  const tabs: { key: Tab; label: string }[] = [
    { key: "forMyDoubts", label: "For my doubts" },
    { key: "sentByMe", label: "Sent by me" },
    { key: "bookings", label: "Bookings" },
  ];

  return (
    <PageTransition>
      <section className="py-8">
        <PageHeading title="Requests" />

        <Tabs tabs={tabs} active={tab} onChange={setTab} variant="underline" />

        {tab === "forMyDoubts" && (
          <>
            {myDoubts.isLoading && <Skeleton height={80} style={{ marginBottom: 12 }} />}
            {myDoubts.isError && (
              <EmptyState
                title="Couldn't load your doubts"
                description="Something went wrong reaching the server."
                action={
                  <Button type="button" onClick={() => myDoubts.refetch()}>
                    Try again
                  </Button>
                }
              />
            )}
            {myDoubts.isSuccess && myDoubts.data.length === 0 && (
              <EmptyState title="No doubts posted yet" description="Post a doubt to start receiving offers to help." />
            )}
            {myDoubts.isSuccess &&
              myDoubts.data.length > 0 &&
              myDoubts.data.map((doubt) => <IncomingRequestsForDoubt key={doubt.id} doubt={doubt} />)}
            {myDoubts.isSuccess && myDoubts.data.length > 0 && hasPendingRequests === false && (
              <EmptyState
                title="No offers waiting"
                description="New offers on your doubts show up here. Offers you've accepted are under Bookings."
              />
            )}
          </>
        )}

        {tab === "sentByMe" && (
          <>
            {sentRequests.isLoading && <Skeleton height={80} style={{ marginBottom: 12 }} />}
            {sentRequests.isError && (
              <EmptyState
                title="Couldn't load your sent offers"
                description="Something went wrong reaching the server."
                action={
                  <Button type="button" onClick={() => sentRequests.refetch()}>
                    Try again
                  </Button>
                }
              />
            )}
            {sentRequests.isSuccess && sentRequests.data.length === 0 && (
              <EmptyState
                title="You haven't offered to help with anything yet"
                description="Offers you send from the feed show up here."
              />
            )}
            {sentRequests.isSuccess &&
              sentRequests.data.map((request) => <SentRequestRow key={request.id} request={request} />)}
          </>
        )}

        {tab === "bookings" && (
          <>
            {(posterBookings.isLoading || resolverBookings.isLoading) && (
              <Skeleton height={80} style={{ marginBottom: 12 }} />
            )}
            {(posterBookings.isError || resolverBookings.isError) && (
              <EmptyState
                title="Couldn't load your bookings"
                description="Something went wrong reaching the server."
                action={
                  <Button
                    type="button"
                    onClick={() => {
                      posterBookings.refetch();
                      resolverBookings.refetch();
                    }}
                  >
                    Try again
                  </Button>
                }
              />
            )}
            {posterBookings.isSuccess &&
              resolverBookings.isSuccess &&
              posterBookings.data.length === 0 &&
              resolverBookings.data.length === 0 && (
                <EmptyState title="No bookings yet" description="Accepted offers turn into bookings here." />
              )}
            {posterBookings.data?.map((booking) => <BookingRow key={booking.id} booking={booking} role="poster" />)}
            {resolverBookings.data?.map((booking) => <BookingRow key={booking.id} booking={booking} role="resolver" />)}
          </>
        )}
      </section>
    </PageTransition>
  );
}
