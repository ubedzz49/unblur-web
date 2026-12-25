"use client";

// The on/off switch used in settings rows.
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className="relative h-6 w-10.5 shrink-0 rounded-full transition-colors disabled:opacity-60"
      style={{ background: checked ? "var(--violet)" : "var(--violet-dim)" }}
    >
      <span className="absolute top-0.5 h-5 w-5 rounded-full transition-all" style={{ background: "var(--paper)", left: checked ? 21 : 3 }} />
    </button>
  );
}
