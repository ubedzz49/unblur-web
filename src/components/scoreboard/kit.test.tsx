import { describe, expect, it } from "vitest";
import { initialsOf } from "./kit";

describe("initialsOf", () => {
  it("takes the first and last name, skipping titles", () => {
    expect(initialsOf("Priya Menon")).toBe("PM");
    expect(initialsOf("Dr. Priya Menon")).toBe("PM");
    expect(initialsOf("asha")).toBe("A");
    expect(initialsOf("Sayyed Ubed Ali")).toBe("SA");
  });

  it("falls back to a question mark", () => {
    expect(initialsOf(null)).toBe("?");
    expect(initialsOf("   ")).toBe("?");
  });
});
