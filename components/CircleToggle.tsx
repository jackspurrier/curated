"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

const OPTIONS = [
  {
    k: "all",
    label: "all curators",
    caption: "everyone on curated",
    icon: (
      <g fill="currentColor">
        <circle cx="6" cy="12" r="2.4" />
        <circle cx="12" cy="12" r="2.4" />
        <circle cx="18" cy="12" r="2.4" />
      </g>
    ),
  },
  {
    k: "curated",
    label: "your selectors",
    caption: "only the curators you've selected",
    icon: <path d="M12 3.5l2.6 5.5 6 .7-4.5 4.1 1.2 5.9L12 16.8l-5.3 2.9 1.2-5.9L3.4 9.7l6-.7z" fill="currentColor" />,
  },
] as const;

/**
 * All curators (everyone) or your selectors (the people you've selected, like following).
 * Switches straight away, keeps the current page on screen while the new one loads, and remembers the choice.
 */
export function CircleToggle({ circle, show, count }: { circle: "all" | "curated"; show?: string; count: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [current, setCurrent] = useOptimistic(circle);

  function pick(k: "all" | "curated") {
    if (k === current) return;
    navigator.vibrate?.(6);
    try {
      document.cookie = `circle=${k}; path=/; max-age=31536000; samesite=lax`;
    } catch {}
    const params = new URLSearchParams({ circle: k, ...(show ? { show } : {}) });
    start(() => {
      setCurrent(k);
      router.replace(`/?${params}`, { scroll: false });
    });
  }

  const caption = OPTIONS.find((o) => o.k === current)!.caption;

  return (
    <div>
      <div className="relative grid w-full grid-cols-2 rounded-full border border-line p-0.5 text-sm" role="tablist" aria-label="Whose posts">
        <span
          aria-hidden
          className="absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-full bg-paper transition-transform duration-200 ease-out"
          style={{ transform: current === "curated" ? "translateX(100%)" : "translateX(0)" }}
        />
        {OPTIONS.map((o) => (
          <button
            key={o.k}
            role="tab"
            aria-selected={current === o.k}
            onClick={() => pick(o.k)}
            className={`relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-full font-medium transition-colors duration-200 ${current === o.k ? "text-ink" : "text-mute"}`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden className="opacity-70">
              {o.icon}
            </svg>
            {o.label}
            {o.k === "curated" && count > 0 && <span className="tabular-nums opacity-60">{count}</span>}
            {pending && current === o.k && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" aria-label="Loading" />}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-center text-[12px] text-mute" aria-live="polite">
        {caption}
      </p>
    </div>
  );
}
