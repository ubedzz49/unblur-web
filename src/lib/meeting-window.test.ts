import { describe, expect, it } from "vitest";
import { isUpcomingBooking } from "./meeting-window";

describe("isUpcomingBooking", () => {
  const now = Date.parse("2026-12-24T15:00:00Z");
  it("drops scheduled sessions whose window has passed", () => {
    expect(isUpcomingBooking({ status: "scheduled", slotAt: "2026-12-24T16:00:00Z", durationMins: 30 }, now)).toBe(true);
    expect(isUpcomingBooking({ status: "scheduled", slotAt: "2026-12-24T10:00:00Z", durationMins: 30 }, now)).toBe(false);
    expect(isUpcomingBooking({ status: "completed", slotAt: "2026-12-24T16:00:00Z", durationMins: 30 }, now)).toBe(false);
  });
});
