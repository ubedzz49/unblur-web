// Looks: a colour theme plus a font theme. Everyone gets one picked for them from their age group
// and what they use Unblur for, and can change it any time from their profile.
//
// The reasoning behind the defaults, from children's and learning UX guidance:
// - Children read colour as the main guide on a page, so their look uses more, brighter colours,
//   big rounded corners and a soft, rounded typeface (uxdesign.cc "Children-first design";
//   UX Magazine "UX design for children").
// - For adults the colours should stay out of the way of the task, so working professionals get
//   a quiet light theme and a plain sans serif.
// - Exam-season students get a calm, cool, low-glare palette and Lexend, a typeface designed to
//   reduce reading strain, because the goal there is staying focused without stress.
// - Teens mostly live in dark mode apps, so theirs is dark with one bright accent.
// - Mentors get a warm, grounded green: it reads as trustworthy and patient.

export const THEME_IDS = [
  "playground",
  "bubblegum",
  "spark",
  "focus",
  "midnight",
  "ocean",
  "professional",
  "forest",
  "sunset",
  "contrast",
] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const FONT_IDS = ["rounded", "friendly", "readable", "clean", "classic", "hyperlegible"] as const;
export type FontId = (typeof FONT_IDS)[number];

export type AgeGroup = "under13" | "13to17" | "18to24" | "25plus";
export type Persona = "student" | "professional" | "mentor";

export interface ThemeInfo {
  id: ThemeId;
  mode: "light" | "dark";
  // background, surface, accent and text, for the preview swatch
  swatch: [string, string, string, string];
  font: FontId;
}

// colours here only drive the picker's preview swatches; the real values live in globals.css
export const THEMES: Record<ThemeId, ThemeInfo> = {
  playground: { id: "playground", mode: "light", swatch: ["#fff8e7", "#ffffff", "#2f80ed", "#2b2350"], font: "friendly" },
  bubblegum: { id: "bubblegum", mode: "light", swatch: ["#fdf2ff", "#ffffff", "#b03fd6", "#3a2150"], font: "rounded" },
  spark: { id: "spark", mode: "dark", swatch: ["#0b1026", "#131a38", "#22d3ee", "#eef2ff"], font: "rounded" },
  focus: { id: "focus", mode: "light", swatch: ["#f4f7fb", "#ffffff", "#3b6fd8", "#1e2a3b"], font: "readable" },
  midnight: { id: "midnight", mode: "dark", swatch: ["#0f0e14", "#181722", "#a78bfa", "#f3f1ea"], font: "classic" },
  ocean: { id: "ocean", mode: "dark", swatch: ["#071a1f", "#0d262d", "#2dd4bf", "#e6f4f1"], font: "clean" },
  professional: { id: "professional", mode: "light", swatch: ["#f7f7f8", "#ffffff", "#1f3a8a", "#16181d"], font: "clean" },
  forest: { id: "forest", mode: "light", swatch: ["#f3f6f0", "#ffffff", "#2f7d4f", "#1f2a1f"], font: "classic" },
  sunset: { id: "sunset", mode: "dark", swatch: ["#1a1012", "#24171a", "#ff8a5b", "#fbede6"], font: "clean" },
  contrast: { id: "contrast", mode: "dark", swatch: ["#000000", "#0b0b0b", "#ffd400", "#ffffff"], font: "hyperlegible" },
};

export interface Look {
  theme: ThemeId;
  font: FontId;
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}

export function isFontId(value: unknown): value is FontId {
  return typeof value === "string" && (FONT_IDS as readonly string[]).includes(value);
}

// The look picked for someone who hasn't chosen one
export function defaultTheme(ageGroup: AgeGroup | null | undefined, persona: Persona | null | undefined): ThemeId {
  if (ageGroup === "under13") return "playground";
  if (ageGroup === "13to17") return "spark";
  if (persona === "mentor") return "forest";
  if (persona === "professional") return "professional";
  if (persona === "student") return "focus";
  if (ageGroup === "25plus") return "professional";
  return "midnight";
}

// What someone sees: their own choices where they made one, our pick everywhere else
export function resolveLook(profile: {
  ageGroup?: AgeGroup | null;
  persona?: Persona | null;
  theme?: string | null;
  fontTheme?: string | null;
}): Look {
  const theme = isThemeId(profile.theme) ? profile.theme : defaultTheme(profile.ageGroup, profile.persona);
  const font = isFontId(profile.fontTheme) ? profile.fontTheme : THEMES[theme].font;
  return { theme, font };
}

export const LOOK_STORAGE_KEY = "unblur:look";

export function applyLook(look: Look) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", look.theme);
  root.setAttribute("data-font", look.font);
  root.style.colorScheme = THEMES[look.theme].mode;
  try {
    window.localStorage.setItem(LOOK_STORAGE_KEY, JSON.stringify(look));
  } catch {
    // private mode: the look still applies, it just isn't remembered before sign-in next time
  }
}
