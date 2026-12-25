"use client";

/** Keep a rating out of the home feed. It still shows on your shelf and the album page. */
export function QuietSwitch({ on, onChange, hint }: { on: boolean; onChange: (v: boolean) => void; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 w-full items-center justify-between gap-4 py-1.5 text-left">
      <span>
        <span className="block text-[15px]">Keep off the cypher</span>
        <span className="block text-sm text-mute">{hint}</span>
      </span>
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-paper" : "bg-line"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-panel transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}
