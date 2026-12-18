"use client";

import { useState, useTransition } from "react";
import { toggleCurate } from "@/app/actions";

/** Make a curator one of your selectors: the people whose taste you follow closely. */
export function CurateButton({ personId, name, curating, size = "md" }: { personId: string; name: string; curating: boolean; size?: "sm" | "md" }) {
  const [on, setOn] = useState(curating);
  const [, start] = useTransition();
  const h = size === "sm" ? "h-9 px-3.5 text-sm" : "h-10 px-4 text-sm";
  return (
    <button
      onClick={() =>
        start(async () => {
          setOn(!on);
          if (!on) navigator.vibrate?.(10);
          await toggleCurate(personId, on);
        })
      }
      aria-pressed={on}
      aria-label={on ? `You've selected ${name}. Tap to unselect.` : `Select ${name}: their posts show in your selectors`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium transition active:scale-95 ${h} ${
        on ? "border border-paper bg-paper text-ink" : "border border-paper/25 text-paper"
      }`}
    >
      {on ? (
        <>
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          selected
        </>
      ) : (
        "+ select"
      )}
    </button>
  );
}
