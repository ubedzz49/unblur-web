"use client";

import { useMe, useUpdateProfile } from "@/lib/queries/users";
import { useToast } from "@/components/ui/Toast";
import { AgeGroup, Persona, applyLook, resolveLook } from "@/lib/looks";

const AGE_GROUPS: { id: AgeGroup; label: string; emoji: string }[] = [
  { id: "under13", label: "Under 13", emoji: "🧸" },
  { id: "13to17", label: "13 to 17", emoji: "🎒" },
  { id: "18to24", label: "18 to 24", emoji: "🎓" },
  { id: "25plus", label: "25 or older", emoji: "💼" },
];

const PERSONAS: { id: Persona; label: string; desc: string; emoji: string }[] = [
  { id: "student", label: "Learning", desc: "School, college or exam prep", emoji: "📚" },
  { id: "professional", label: "Working", desc: "Skills for my job", emoji: "🧑‍💻" },
  { id: "mentor", label: "Teaching", desc: "I mostly help others", emoji: "🧑‍🏫" },
];

// Two quick questions that set the default look. Answering applies the new look right away, so
// the person sees Unblur change to suit them.
export function AboutYouPicker() {
  const me = useMe();
  const updateProfile = useUpdateProfile();
  const { showToast } = useToast();
  if (!me.data) return null;
  const profile = me.data;

  async function save(update: { ageGroup?: AgeGroup; persona?: Persona }) {
    applyLook(resolveLook({ ...profile, ...update }));
    try {
      await updateProfile.mutateAsync(update);
    } catch {
      applyLook(resolveLook(profile));
      showToast("Couldn't save that — try again.", "error");
    }
  }

  const chip = (selected: boolean) =>
    selected
      ? { background: "var(--violet)", color: "var(--ink-strong)", borderColor: "transparent" }
      : { background: "var(--surface)", borderColor: "var(--line)" };

  return (
    <div>
      <p className="mb-2.5 text-sm font-semibold">How old are you?</p>
      <div className="mb-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="radiogroup" aria-label="Age group">
        {AGE_GROUPS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={profile.ageGroup === a.id}
            onClick={() => save({ ageGroup: a.id })}
            className="rounded-2xl border px-3 py-3 text-center text-sm font-bold transition-transform hover:-translate-y-0.5"
            style={chip(profile.ageGroup === a.id)}
          >
            <span className="mb-1 block text-2xl" aria-hidden>
              {a.emoji}
            </span>
            {a.label}
          </button>
        ))}
      </div>
      {profile.ageGroup === "under13" && (
        <p className="mb-2 text-xs text-muted-foreground">
          Great to have you! Please use Unblur with a parent or guardian nearby.
        </p>
      )}

      <p className="mb-2.5 mt-5 text-sm font-semibold">What brings you here?</p>
      <div className="grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="What brings you here">
        {PERSONAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={profile.persona === p.id}
            onClick={() => save({ persona: p.id })}
            className="rounded-2xl border px-3.5 py-3 text-left transition-transform hover:-translate-y-0.5"
            style={chip(profile.persona === p.id)}
          >
            <span className="mr-1.5 text-xl" aria-hidden>
              {p.emoji}
            </span>
            <span className="text-sm font-bold">{p.label}</span>
            <span className="mt-0.5 block text-xs opacity-80">{p.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
