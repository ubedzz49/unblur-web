import { describe, expect, it } from "vitest";
import { sessionsRecorded } from "./recording";

describe("sessionsRecorded", () => {
  it("defaults to on when the flag is unset or anything but false", () => {
    expect(sessionsRecorded(undefined)).toBe(true);
    expect(sessionsRecorded("true")).toBe(true);
    expect(sessionsRecorded("")).toBe(true);
  });
  it("is off only when explicitly false", () => {
    expect(sessionsRecorded("false")).toBe(false);
    expect(sessionsRecorded(" FALSE ")).toBe(false);
  });
});
