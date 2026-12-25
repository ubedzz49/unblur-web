"use client";

import { sessionsRecorded } from "@/lib/recording";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageTransition } from "@/components/ui/PageTransition";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useBooking, useCancelBooking, useSubmitRating } from "@/lib/queries/resolution";
import { useConfirmPayment, usePayment } from "@/lib/queries/payments";
import { usePublicUser } from "@/lib/queries/users";
import { isMeetingWindowOver } from "@/lib/meeting-window";
import { Button, type ButtonStatus } from "@/components/ui/Button";
import { Card, EmptyState, Pill, SectionLabel } from "@/components/scoreboard/kit";
import { VideoCallEmbed } from "@/components/VideoCallEmbed";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { paymentStatusLabel } from "@/lib/event-status";
import { formatPrice } from "@/lib/money";
import { ApiError } from "@/lib/api";
import { useShareSessionAsClip } from "@/lib/queries/clips";
import { useCredits } from "@/lib/queries/credits";

const formatAmount = formatPrice;

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleString(intlLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between border-b border-border py-3 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="num font-medium">{children}</span>
    </div>
  );
}

function RatingCard({ bookingId, resolverName, canShare }: { bookingId: string; resolverName: string; canShare: boolean }) {
  const { showToast } = useToast();
  const submitRating = useSubmitRating();
  const shareClip = useShareSessionAsClip();
  const [rating, setRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState("");
  const [shareAsClip, setShareAsClip] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit() {
    if (rating < 1 || rating > 5 || submitRating.isPending) return;
    try {
      await submitRating.mutateAsync({ bookingId, rating, feedbackText: feedbackText || undefined });
      setSubmitted(true);
      showToast("Thanks for rating this session");
      if (canShare && shareAsClip) {
        // sharing is separate from the rating: if it is refused, the rating still stands
        try {
          await shareClip.mutateAsync(bookingId);
          showToast("Thanks for sharing. We'll let you know when the clip is ready.");
        } catch (err) {
          showToast(err instanceof ApiError ? err.message : "Couldn't share this session as a clip.", "error");
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't submit that rating — try again.", "error");
    }
  }

  return (
    <div className="mt-9">
      <SectionLabel>After the session</SectionLabel>
      <Card className="p-6">
        {submitted ? (
          <p className="text-center text-sm font-semibold">You rated this session {rating}★. Thanks!</p>
        ) : (
          <>
            <p className="text-center text-sm text-muted-foreground">How did the session go with {resolverName}?</p>
            <div className="my-4.5 flex justify-center gap-2" role="group" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={rating >= n}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  onClick={() => setRating(n)}
                  className="text-[34px] leading-none"
                  style={{ color: rating >= n ? "var(--gold)" : "var(--line)" }}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              aria-label="Optional feedback"
              placeholder={`Optional feedback for ${resolverName}`}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              className="mb-4 min-h-[80px] w-full rounded-lg border border-border bg-muted p-3.5 text-sm text-foreground"
            />
            {canShare && (
              <label className="mb-4 flex items-start gap-2.5 text-[13px]">
                <input type="checkbox" checked={shareAsClip} onChange={(e) => setShareAsClip(e.target.checked)} className="mt-0.5" />
                <span>
                  Let others with the same doubt learn from this session.
                  <span className="block text-xs text-muted-foreground">
                    A short audio clip of the explanation, if {resolverName} allows clips. No names or faces, and you can withdraw it later.
                  </span>
                </span>
              </label>
            )}
            <Button
              type="button"
              disabled={rating < 1 || rating > 5 || submitRating.isPending}
              onClick={handleSubmit}
            >
              Submit rating
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}

export default function BookingPaymentPage() {
  const params = useParams<{ id: string }>();
  const bookingId = params.id;
  const { showToast } = useToast();

  const booking = useBooking(bookingId);
  const payment = usePayment(booking.data?.paymentId);
  const confirmPayment = useConfirmPayment();
  const cancelBooking = useCancelBooking();
  const resolver = usePublicUser(booking.data?.resolverUserId);
  const [payStatus, setPayStatus] = useState<ButtonStatus>("idle");
  const [cancelling, setCancelling] = useState(false);
  const [inCall, setInCall] = useState(false);
  const isCredits = payment.data?.currency === "CREDITS";
  const credits = useCredits();
  const myUserId = payment.data?.userId;

  async function handlePay() {
    if (!payment.data || payStatus === "loading") return;
    setPayStatus("loading");
    try {
      const updated = await confirmPayment.mutateAsync(payment.data.id);
      if (updated.status === "completed") {
        setPayStatus("success");
        showToast("Payment confirmed");
      } else {
        setPayStatus("idle");
        showToast("Payment didn't go through (sandbox) — try again.", "error");
      }
    } catch (err) {
      setPayStatus("idle");
      // 402: over a parent's monthly limit, or not enough credits; the message says which
      showToast(err instanceof Error ? err.message : "Payment failed — try again.", "error");
      if (err instanceof ApiError && err.code === "insufficient_credits") credits.refetch();
    }
  }

  async function handleCancel() {
    if (!booking.data || cancelling) return;
    setCancelling(true);
    try {
      await cancelBooking.mutateAsync(booking.data.id);
      showToast("Booking cancelled, full refund issued");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't cancel that booking — try again.", "error");
    } finally {
      setCancelling(false);
    }
  }

  if (booking.isLoading || (booking.isSuccess && payment.isLoading)) {
    return (
      <PageTransition>
        <section className="mx-auto max-w-[640px] py-10 px-5">
          <Card className="max-w-[440px] p-6">
            <Skeleton width="60%" height={18} style={{ marginBottom: 12 }} />
            <Skeleton width="100%" height={14} style={{ marginBottom: 8 }} />
            <Skeleton width="80%" height={14} style={{ marginBottom: 20 }} />
            <Skeleton width="100%" height={44} />
          </Card>
        </section>
      </PageTransition>
    );
  }

  if (booking.isError || !booking.data) {
    return (
      <section className="mx-auto max-w-[640px] py-10 px-5">
        <EmptyState
          title="Couldn't load this booking"
          description="Something went wrong reaching the server."
          action={
            <Button type="button" onClick={() => booking.refetch()}>
              Try again
            </Button>
          }
        />
      </section>
    );
  }

  if (payment.isError || !payment.data) {
    return (
      <section className="mx-auto max-w-[640px] py-10 px-5">
        <EmptyState
          title="Couldn't load the payment"
          description="Something went wrong reaching the server."
          action={
            <Button type="button" onClick={() => payment.refetch()}>
              Try again
            </Button>
          }
        />
      </section>
    );
  }

  const isCompleted = payment.data.status === "completed";
  const meetingEnded = isMeetingWindowOver(booking.data.slotAt, booking.data.durationMins);
  const resolverName = resolver.data?.name ?? "your resolver";

  return (
    <PageTransition>
      <section className="mx-auto max-w-[640px] px-5 pb-24 pt-12">
        {isCompleted && (
          <Pill tone="success" className="mb-6">
            Booking confirmed
          </Pill>
        )}
        <h1 className="mb-2 text-fluid-title">
          {isCompleted ? `${resolverName} is expecting you` : "Confirm your booking"}
        </h1>
        <p className="mb-8 text-[14.5px] text-muted-foreground">{booking.data.durationMins} minute session</p>

        <Card className="mb-5 p-6">
          <DetailRow label="Resolver">{resolverName}</DetailRow>
          <DetailRow label="Duration">{booking.data.durationMins} minutes</DetailRow>
          <DetailRow label="Amount">{formatAmount(payment.data.amountCents, payment.data.currency)}</DetailRow>
          <DetailRow label="Starts">{formatSlot(booking.data.slotAt)}</DetailRow>
          <DetailRow label="Payment status">{paymentStatusLabel(payment.data.status)}</DetailRow>
        </Card>

        {isCompleted ? (
          <>
            {!meetingEnded && sessionsRecorded() && (
              <Card className="mb-5 flex items-center gap-2.5 px-4.5 py-3.5 text-[12.5px] text-muted-foreground">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
                This session is recorded for quality and safety and automatically deleted an hour after it ends.
              </Card>
            )}

            {meetingEnded ? (
              <p className="font-semibold">This meeting has ended.</p>
            ) : booking.data.joinUrl ? (
              <>
                {inCall ? (
                  <div className="mb-3">
                    <VideoCallEmbed joinUrl={booking.data.joinUrl} onLeave={() => setInCall(false)} />
                  </div>
                ) : (
                  <Button type="button" className="mb-3" onClick={() => setInCall(true)}>
                    Join meeting
                  </Button>
                )}
                {booking.data.status === "scheduled" && (
                  <Button type="button" variant="secondary" disabled={cancelling} onClick={handleCancel}>
                    Cancel booking, full refund
                  </Button>
                )}
              </>
            ) : (
              <p className="font-semibold">You&apos;re all set — the meeting link will appear here once it&apos;s ready.</p>
            )}

            {booking.data.status === "completed" && (
              <RatingCard bookingId={booking.data.id} resolverName={resolverName} canShare={booking.data.posterUserId === myUserId} />
            )}
          </>
        ) : (
          <>
            {isCredits ? (
              <p className="mb-4 text-sm text-muted-foreground">
                Paid from your teach-to-learn credits
                {credits.data ? `: you have ${credits.data.balance}` : ""}. The helper receives them after the session.
              </p>
            ) : (
              <p className="mb-4 text-sm text-muted-foreground">
                This is a sandbox payment — no real money moves, it just simulates the payment completing.
              </p>
            )}
            <Button
              type="button"
              status={payStatus === "loading" ? "loading" : "idle"}
              loadingLabel="Processing…"
              onClick={handlePay}
            >
              {isCredits ? `Pay ${formatAmount(payment.data.amountCents, "CREDITS")}` : `Pay ${formatAmount(payment.data.amountCents, "INR")} (sandbox)`}
            </Button>
          </>
        )}
      </section>
    </PageTransition>
  );
}
