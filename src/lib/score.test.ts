import { describe, expect, it } from "vitest";
import { formatScore, formatSpeakingTime } from "./score";

describe("score formatting", () => {
  it("shows GD scores to one decimal", () => {
    expect(formatScore(64.28571428571429)).toBe("64.3");
    expect(formatScore(0)).toBe("0.0");
    expect(formatScore(Number.NaN)).toBe("0.0");
  });

  it("shows short speaking times in seconds and long ones in hours", () => {
    expect(formatSpeakingTime(7)).toBe("7 sec");
    expect(formatSpeakingTime(0)).toBe("0 min");
    expect(formatSpeakingTime(150)).toBe("3 min");
    expect(formatSpeakingTime(3900)).toBe("1 h 5 min");
  });
});
