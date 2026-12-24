"use client";

import { useRef, useState } from "react";

const PATH = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z";

function Star({ fill, size }: { fill: number; size: number }) {
  // fill: 0, 0.5 or 1
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden>
      <defs>
        <clipPath id={`h${size}`}>
          <rect x="0" y="0" width="12" height="24" />
        </clipPath>
      </defs>
      <path d={PATH} fill="currentColor" className="text-line" />
      {fill === 1 && <path d={PATH} fill="#151515" />}
      {fill === 0.5 && <path d={PATH} fill="#151515" clipPath={`url(#h${size})`} />}
    </svg>
  );
}

/** Read-only stars, e.g. ★★★½ */
export function Stars({ value, size = 14 }: { value: number | null; size?: number }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-[1px]" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} fill={value >= i ? 1 : value >= i - 0.5 ? 0.5 : 0} />
      ))}
    </span>
  );
}

/** Stars with the two-decimal score beside them. */
export function Score({ log, size = 14 }: { log: { rating: number | string | null; score?: number | string | null }; size?: number }) {
  if (!log.rating) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Stars value={Number(log.rating)} size={size} />
      <span className="text-sm tabular-nums text-mute">{Number(log.score ?? log.rating).toFixed(2)}</span>
    </span>
  );
}

const LABELS: Record<number, string> = {
  0.5: "Not for me",
  1: "Poor",
  1.5: "Weak",
  2: "Mixed",
  2.5: "Decent",
  3: "Good",
  3.5: "Really good",
  4: "Great",
  4.5: "Brilliant",
  5: "All-timer",
};

/**
 * Slide your thumb across the stars to rate in half steps.
 * Tap the current rating again to clear it.
 */
export function StarInput({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const startValue = useRef<number | null>(null);
  const moved = useRef(false);

  function at(clientX: number) {
    const r = ref.current!.getBoundingClientRect();
    const x = Math.min(Math.max(clientX - r.left, 0), r.width);
    const v = Math.ceil((x / r.width) * 10) / 2;
    return Math.max(0.5, v);
  }

  const shown = drag ?? value ?? 0;

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Rating"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value ?? 0}
        aria-valuetext={value ? `${value} stars` : "No rating"}
        className="flex touch-none select-none items-center gap-1 py-2"
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          startValue.current = value;
          moved.current = false;
          setDrag(at(e.clientX));
          navigator.vibrate?.(5);
        }}
        onPointerMove={(e) => {
          if (drag === null) return;
          const v = at(e.clientX);
          if (v !== drag) {
            moved.current = true;
            setDrag(v);
            navigator.vibrate?.(3);
          }
        }}
        onPointerUp={() => {
          if (drag === null) return;
          // Tapping the same rating without sliding clears it.
          if (!moved.current && drag === startValue.current) onChange(null);
          else onChange(drag);
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") onChange(Math.min(5, (value ?? 0) + 0.5));
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") onChange(value && value > 0.5 ? value - 0.5 : null);
          if (e.key === "Backspace" || e.key === "Delete") onChange(null);
        }}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={drag !== null && Math.ceil(shown) === i ? "scale-110 transition" : "transition"}>
            <Star size={46} fill={shown >= i ? 1 : shown >= i - 0.5 ? 0.5 : 0} />
          </span>
        ))}
      </div>
      <p className="h-5 text-sm text-mute">{shown ? `${shown} · ${LABELS[shown]}` : "Slide to rate"}</p>
    </div>
  );
}
