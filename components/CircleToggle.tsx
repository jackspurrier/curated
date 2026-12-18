"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

const OPTIONS = [
  { k: "all", label: "curators", hint: "everyone in the group" },
  { k: "curated", label: "selectors", hint: "only your selectors: the curators you've picked" },
] as const;

/**
 * Curators (everyone) or curated (your picks). Switches straight away, keeps the
 * current page on screen while the new one loads, and remembers the choice.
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

  return (
    <div className="relative grid w-full grid-cols-2 rounded-full border border-line p-0.5 text-sm" role="tablist" aria-label="Whose posts">
      {/* the sliding highlight */}
      <span
        aria-hidden
        className="absolute bottom-0.5 top-0.5 w-[calc(50%-2px)] rounded-full bg-paper transition-transform duration-200 ease-out"
        style={{ transform: current === "curated" ? "translateX(calc(100% + 0px))" : "translateX(0)", left: 2 }}
      />
      {OPTIONS.map((o) => (
        <button
          key={o.k}
          role="tab"
          aria-selected={current === o.k}
          title={o.hint}
          onClick={() => pick(o.k)}
          className={`relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-full font-medium transition-colors duration-200 ${current === o.k ? "text-ink" : "text-mute"}`}
        >
          {o.label}
          {o.k === "curated" && count > 0 && <span className="tabular-nums opacity-60">{count}</span>}
          {pending && current === o.k && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" aria-label="Loading" />}
        </button>
      ))}
    </div>
  );
}
