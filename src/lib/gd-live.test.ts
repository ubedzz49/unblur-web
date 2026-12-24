import { describe, expect, it } from "vitest";
import { liveSpokenSeconds } from "./gd-live";

const speaker = { userId: "u", spokenSeconds: 20, limitSeconds: 120 };

describe("liveSpokenSeconds", () => {
  it("adds the turn in progress, measured against the server's clock", () => {
    // local clock is 5s behind the server
    expect(liveSpokenSeconds({ ...speaker, speakingSince: 100_000 }, 5_000, 102_000)).toBe(27);
  });

  it("uses the stored total when the person isn't speaking, and never passes the limit", () => {
    expect(liveSpokenSeconds({ ...speaker, speakingSince: null }, 0, 999_999)).toBe(20);
    expect(liveSpokenSeconds({ ...speaker, speakingSince: 0 + 1 }, 0, 10_000_000)).toBe(120);
  });
});
