// A booking's meeting link stays valid through its scheduled slot plus a grace buffer, mirroring
// how a normal calendar meeting shows as "ended" once its time has passed -- not tied to whether
// anyone actually joined.
const EXPIRY_BUFFER_MINS = 15;

export function isMeetingWindowOver(slotAt: string, durationMins: number, now: number = Date.now()): boolean {
  const endTime = new Date(slotAt).getTime() + durationMins * 60_000;
  return now > endTime + EXPIRY_BUFFER_MINS * 60_000;
}

// scheduled and not over yet: a session whose window has passed (the same rule as the "Meeting
// ended" state on Requests) isn't upcoming, even if nobody marked it complete
export function isUpcomingBooking(
  booking: { status: string; slotAt: string; durationMins: number },
  now: number = Date.now(),
): boolean {
  return booking.status === "scheduled" && !isMeetingWindowOver(booking.slotAt, booking.durationMins, now);
}
