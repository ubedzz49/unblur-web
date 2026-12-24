import { describe, expect, it } from "vitest";
import { formatSessionTime } from "./format-session-time";

describe("formatSessionTime", () => {
  it("leaves out seconds and the year", () => {
    const text = formatSessionTime("2026-12-24T15:02:13.000Z");
    expect(text).not.toMatch(/:13\b/);
    expect(text).not.toContain("2026");
    expect(text).toMatch(/Dec/);
  });
});
