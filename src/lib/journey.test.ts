import { describe, expect, it } from "vitest";
import { badges, encouragement, nextBadge, timeOfDayGreeting } from "./journey";

const NONE = { doubtsPosted: 0, sessionsAttended: 0, minutesResolved: 0, ratingCount: 0, avgRating: 0, gdPoints: 0, minutesListener: 0 };

describe("timeOfDayGreeting", () => {
  it("follows the clock", () => {
    expect(timeOfDayGreeting(9).text).toBe("Good morning");
    expect(timeOfDayGreeting(14).text).toBe("Good afternoon");
    expect(timeOfDayGreeting(19).text).toBe("Good evening");
    expect(timeOfDayGreeting(2).text).toBe("Up late");
  });
});

describe("encouragement", () => {
  it("speaks to children like children", () => {
    expect(encouragement("under13", "student", 0)).toMatch(/!/);
  });

  it("changes from day to day but is stable within a day", () => {
    expect(encouragement("18to24", "student", 5)).toBe(encouragement("18to24", "student", 5));
    expect(new Set([0, 1, 2].map((d) => encouragement("25plus", "professional", d))).size).toBe(3);
  });
});

describe("badges", () => {
  it("starts with nothing earned and points at asking a first doubt", () => {
    const all = badges(NONE);
    expect(all.every((b) => !b.earned)).toBe(true);
    expect(nextBadge(all)?.id).toBe("first-question");
  });

  it("earns badges from what someone has done", () => {
    const all = badges({ ...NONE, doubtsPosted: 2, sessionsAttended: 5, minutesResolved: 120, ratingCount: 4, avgRating: 4.8 });
    const earned = all.filter((b) => b.earned).map((b) => b.id);
    expect(earned).toEqual(["first-question", "first-session", "five-sessions", "first-help", "five-stars", "hundred"]);
    expect(nextBadge(all)?.id).toBe("speaker");
  });
});
