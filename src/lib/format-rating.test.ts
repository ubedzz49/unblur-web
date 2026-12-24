import { describe, expect, it } from "vitest";
import { formatAvgRating } from "./format-rating";

describe("formatAvgRating", () => {
  it("shows a dash when there are no ratings", () => {
    expect(formatAvgRating({ avgRating: 0, ratingCount: 0 })).toBe("—");
  });
  it("shows one decimal once rated", () => {
    expect(formatAvgRating({ avgRating: 4.567, ratingCount: 3 })).toBe("4.6");
  });
});
