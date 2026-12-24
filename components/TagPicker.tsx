"use client";

import { useState } from "react";
import { FAMILIES, MAX_TAGS, THEMES, label } from "@/lib/themes";

/** "What got you?": tap up to five. A few that suit the record first, the rest one tap away. */
export function TagPicker({ value, onChange, suggested }: { value: string[]; onChange: (v: string[]) => void; suggested: string[] }) {
  const [all, setAll] = useState(false);
  const full = value.length >= MAX_TAGS;
  const toggle = (id: string) => {
    if (value.includes(id)) onChange(value.filter((x) => x !== id));
    else if (!full) {
      navigator.vibrate?.(6);
      onChange([...value, id]);
    }
  };
  const chip = (id: string) => {
    const on = value.includes(id);
    return (
      <button
        key={id}
        type="button"
        aria-pressed={on}
        disabled={!on && full}
        onClick={() => toggle(id)}
        className={`h-10 rounded-full border px-3.5 text-[15px] transition active:scale-95 disabled:opacity-35 ${on ? "border-paper bg-paper text-ink" : "border-line bg-ink"}`}
      >
        {label(id)}
      </button>
    );
  };
  // Picked ones stay in view even if they came from the full list.
  const first = [...suggested, ...value.filter((v) => !suggested.includes(v))];
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-mute">what got you?{full ? " that's five" : ""}</p>
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="-my-2 py-2 text-sm text-mute">
          {all ? "fewer" : "all"}
        </button>
      </div>
      {!all ? (
        <div className="mt-1.5 flex flex-wrap gap-1.5">{first.map(chip)}</div>
      ) : (
        <div className="mt-1 space-y-3">
          {FAMILIES.map((f) => (
            <div key={f.key}>
              <p className="text-xs text-mute">{f.label}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">{THEMES.filter((x) => x.family === f.key).map((x) => chip(x.id))}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
