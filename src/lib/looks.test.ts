import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, MIN_CONTRAST_RATIO } from "./theme";
import { THEME_IDS, defaultTheme, resolveLook } from "./looks";

describe("defaultTheme", () => {
  it("gives children the playful look and teens the bright dark one, whatever they use Unblur for", () => {
    expect(defaultTheme("under13", "student")).toBe("playground");
    expect(defaultTheme("13to17", "mentor")).toBe("spark");
  });

  it("picks by persona for adults", () => {
    expect(defaultTheme("18to24", "student")).toBe("focus");
    expect(defaultTheme("25plus", "professional")).toBe("professional");
    expect(defaultTheme("25plus", "mentor")).toBe("forest");
  });

  it("falls back to midnight when we know nothing", () => {
    expect(defaultTheme(null, null)).toBe("midnight");
  });
});

describe("resolveLook", () => {
  it("uses the person's own choices over our pick", () => {
    expect(resolveLook({ ageGroup: "under13", theme: "ocean", fontTheme: "readable" })).toEqual({
      theme: "ocean",
      font: "readable",
    });
  });

  it("takes the font that goes with the theme when only the theme is chosen", () => {
    expect(resolveLook({ ageGroup: "under13" })).toEqual({ theme: "playground", font: "friendly" });
    expect(resolveLook({ theme: "contrast" })).toEqual({ theme: "contrast", font: "hyperlegible" });
  });

  it("ignores a theme name it doesn't know", () => {
    expect(resolveLook({ theme: "neon", persona: "student" }).theme).toBe("focus");
  });
});

describe("theme colours in globals.css", () => {
  const css = readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");

  function themeVars(id: string): Record<string, string> {
    const block = new RegExp(`:root\\[data-theme="${id}"\\] \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
    return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  }

  it.each(THEME_IDS)("%s keeps body text readable on its page and cards", (id) => {
    const v = themeVars(id);
    expect(v.paper, `${id} has no text colour`).toBeTruthy();
    expect(contrastRatio(v.paper, v.ink)!).toBeGreaterThanOrEqual(MIN_CONTRAST_RATIO);
    expect(contrastRatio(v.paper, v.surface)!).toBeGreaterThanOrEqual(MIN_CONTRAST_RATIO);
    expect(contrastRatio(v.dim, v.surface)!).toBeGreaterThanOrEqual(3);
  });

  it.each(THEME_IDS)("%s keeps button text readable on its accent colour", (id) => {
    const v = themeVars(id);
    expect(contrastRatio(v["ink-strong"], v.violet)!).toBeGreaterThanOrEqual(3);
  });
});
