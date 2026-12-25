"use client";

// The learner's consent to turn a session into an answer clip, asked when they rate it. Used by
// both rating forms (the Requests list and the booking page), so the wording stays the same.
export function ShareClipOption({ helperName, checked, onChange }: { helperName: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="mb-3 flex items-start gap-2.5 text-[13px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5" />
      <span>
        Let others with the same doubt learn from this session.
        <span className="block text-xs text-muted-foreground">
          A short clip of the explanation: the audio, and the whiteboard if it was used. Only if {helperName} allows clips. No names or faces, and you can withdraw it later.
        </span>
      </span>
    </label>
  );
}
