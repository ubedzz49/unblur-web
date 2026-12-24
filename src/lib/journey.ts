import type { AgeGroup, Persona } from "@/lib/looks";

// The friendly, low-pressure layer on the home page: a greeting for the time of day, a line of
// encouragement in the right voice for the person's age, and badges for the things they've done.
// Kept plain and kind on purpose: the goal is that asking for help never feels like a test.

export function timeOfDayGreeting(hour: number): { text: string; emoji: string } {
  if (hour < 5) return { text: "Up late", emoji: "🌙" };
  if (hour < 12) return { text: "Good morning", emoji: "☀️" };
  if (hour < 17) return { text: "Good afternoon", emoji: "🌤️" };
  if (hour < 21) return { text: "Good evening", emoji: "🌇" };
  return { text: "Good night", emoji: "🌙" };
}

const LINES: Record<"kid" | "teen" | "student" | "professional" | "mentor", string[]> = {
  kid: [
    "Every question makes your brain bigger!",
    "Stuck? That's how learning starts. Let's ask!",
    "You're a super learner. Keep going!",
  ],
  teen: [
    "No question is too small. Seriously.",
    "Stuck for 10 minutes beats stuck for 10 days.",
    "Real people, real answers. Ask away.",
  ],
  student: [
    "One doubt at a time. You've got this.",
    "Clear it now, and it won't follow you to the exam.",
    "Asking early is the smart move.",
  ],
  professional: [
    "Small questions, big progress.",
    "Fifteen minutes with someone who's done it saves hours.",
    "Learn it once, properly.",
  ],
  mentor: [
    "Someone out there is stuck on what you already know.",
    "Your answer might be the one that makes it click.",
    "Thanks for helping people get unstuck.",
  ],
};

export function encouragement(ageGroup: AgeGroup | null | undefined, persona: Persona | null | undefined, day: number): string {
  const voice =
    ageGroup === "under13"
      ? "kid"
      : ageGroup === "13to17"
        ? "teen"
        : persona === "mentor"
          ? "mentor"
          : persona === "professional"
            ? "professional"
            : "student";
  const lines = LINES[voice];
  return lines[Math.abs(day) % lines.length];
}

export interface JourneyCounts {
  doubtsPosted: number;
  sessionsAttended: number;
  minutesResolved: number;
  ratingCount: number;
  avgRating: number;
  gdPoints: number;
  minutesListener: number;
}

export interface Badge {
  id: string;
  emoji: string;
  name: string;
  desc: string;
  earned: boolean;
}

export function badges(c: JourneyCounts): Badge[] {
  return [
    { id: "first-question", emoji: "🙋", name: "Curious mind", desc: "Asked your first doubt", earned: c.doubtsPosted >= 1 },
    { id: "first-session", emoji: "🤝", name: "Got unstuck", desc: "Finished your first session", earned: c.sessionsAttended >= 1 },
    { id: "five-sessions", emoji: "🚀", name: "On a roll", desc: "Five sessions done", earned: c.sessionsAttended >= 5 },
    { id: "first-help", emoji: "💡", name: "Helper", desc: "Resolved someone's doubt", earned: c.minutesResolved > 0 },
    {
      id: "five-stars",
      emoji: "⭐",
      name: "Crowd favourite",
      desc: "4.5+ average from 3 ratings",
      earned: c.ratingCount >= 3 && c.avgRating >= 4.5,
    },
    { id: "speaker", emoji: "🎤", name: "Found your voice", desc: "Spoke in a group discussion", earned: c.gdPoints > 0 || c.minutesListener > 0 },
    { id: "hundred", emoji: "🏅", name: "Century", desc: "100 minutes resolved", earned: c.minutesResolved >= 100 },
  ];
}

// the next goal worth showing: the first badge not yet earned, in the order above
export function nextBadge(all: Badge[]): Badge | null {
  return all.find((b) => !b.earned) ?? null;
}
