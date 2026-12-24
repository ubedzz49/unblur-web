"use client";

import { Check } from "lucide-react";
import { useMe, useUpdateProfile } from "@/lib/queries/users";
import { useToast } from "@/components/ui/Toast";
import { FONT_IDS, FontId, THEME_IDS, THEMES, ThemeId, applyLook, resolveLook } from "@/lib/looks";

export const THEME_NAMES: Record<ThemeId, { name: string; desc: string }> = {
  playground: { name: "Playground", desc: "Sunny and playful" },
  bubblegum: { name: "Bubblegum", desc: "Soft, bright pastels" },
  spark: { name: "Spark", desc: "Dark with an electric pop" },
  focus: { name: "Focus", desc: "Calm and easy on the eyes" },
  midnight: { name: "Midnight", desc: "Deep violet dark" },
  ocean: { name: "Ocean", desc: "Cool teal dark" },
  professional: { name: "Professional", desc: "Clean and quiet" },
  forest: { name: "Forest", desc: "Warm, grounded green" },
  sunset: { name: "Sunset", desc: "Cosy warm dark" },
  contrast: { name: "High contrast", desc: "Maximum readability" },
};

export const FONT_NAMES: Record<FontId, { name: string; family: string }> = {
  rounded: { name: "Rounded", family: "var(--font-nunito)" },
  friendly: { name: "Friendly", family: "var(--font-baloo)" },
  readable: { name: "Easy reading", family: "var(--font-lexend)" },
  clean: { name: "Clean", family: "var(--font-inter)" },
  classic: { name: "Classic", family: "var(--font-fraunces)" },
  hyperlegible: { name: "Hyperlegible", family: "var(--font-atkinson)" },
};

// Colour and font choice for the profile page. Picking applies straight away; "Automatic" goes
// back to the look chosen for the person's age group and persona.
export function LookPicker() {
  const me = useMe();
  const updateProfile = useUpdateProfile();
  const { showToast } = useToast();
  if (!me.data) return null;

  const current = resolveLook(me.data);
  const auto = resolveLook({ ageGroup: me.data.ageGroup, persona: me.data.persona });
  const themeIsAuto = !me.data.theme;
  const fontIsAuto = !me.data.fontTheme;

  async function save(update: { theme?: ThemeId | null; fontTheme?: FontId | null }) {
    const next = resolveLook({ ...me.data!, ...update });
    applyLook(next);
    try {
      await updateProfile.mutateAsync(update);
    } catch {
      applyLook(current);
      showToast("Couldn't save your look — try again.", "error");
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">Colour theme</p>
        <button
          type="button"
          onClick={() => save({ theme: null })}
          aria-pressed={themeIsAuto}
          className="rounded-full border border-border px-3 py-1 text-xs font-semibold"
          style={themeIsAuto ? { background: "var(--violet)", color: "var(--ink-strong)", borderColor: "transparent" } : undefined}
        >
          Automatic ({THEME_NAMES[auto.theme].name})
        </button>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-5" role="radiogroup" aria-label="Colour theme">
        {THEME_IDS.map((id) => {
          const [bg, surface, accent, text] = THEMES[id].swatch;
          const selected = current.theme === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => save({ theme: id })}
              className="relative overflow-hidden rounded-xl border text-left transition-transform hover:-translate-y-0.5"
              style={{ borderColor: selected ? "var(--violet)" : "var(--line)", borderWidth: selected ? 2 : 1 }}
            >
              <div className="p-2.5" style={{ background: bg }}>
                <div className="mb-1.5 h-5 rounded-md" style={{ background: surface }} />
                <div className="flex gap-1">
                  <span className="h-3 w-8 rounded-full" style={{ background: accent }} />
                  <span className="h-3 w-5 rounded-full opacity-60" style={{ background: text }} />
                </div>
              </div>
              <div className="px-2.5 py-2" style={{ background: "var(--surface)" }}>
                <p className="text-[13px] font-bold">{THEME_NAMES[id].name}</p>
                <p className="text-[11px] text-muted-foreground">{THEME_NAMES[id].desc}</p>
              </div>
              {selected && (
                <span
                  className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full"
                  style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
                >
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">Font</p>
        <button
          type="button"
          onClick={() => save({ fontTheme: null })}
          aria-pressed={fontIsAuto}
          className="rounded-full border border-border px-3 py-1 text-xs font-semibold"
          style={fontIsAuto ? { background: "var(--violet)", color: "var(--ink-strong)", borderColor: "transparent" } : undefined}
        >
          Automatic ({FONT_NAMES[THEMES[current.theme].font].name})
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Font">
        {FONT_IDS.map((id) => {
          const selected = current.font === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => save({ fontTheme: id })}
              className="rounded-xl border px-3 py-2.5 text-left"
              style={{ borderColor: selected ? "var(--violet)" : "var(--line)", borderWidth: selected ? 2 : 1 }}
            >
              <p className="text-[17px] font-bold" style={{ fontFamily: FONT_NAMES[id].family }}>
                Aa Bb 123
              </p>
              <p className="text-[11px] text-muted-foreground">{FONT_NAMES[id].name}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
