"use client";

import { useState } from "react";

/** Opens the phone's share sheet, or copies the link where that isn't available. */
export function ShareButton({ title, text, url, label = "Share", compact = false }: { title: string; text: string; url?: string; label?: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const link = url ? new URL(url, window.location.origin).href : window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: link });
      } catch {
        /* cancelled */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  const icon = (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  if (compact)
    return (
      <button onClick={share} aria-label={copied ? "Link copied" : label} className="inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm text-mute">
        {icon}
        {copied && "Copied"}
      </button>
    );

  return (
    <button onClick={share} className="mt-3 flex h-10 items-center gap-2 rounded-full bg-panel/80 px-4 text-sm font-medium text-paper backdrop-blur">
      {icon}
      {copied ? "Link copied" : label}
    </button>
  );
}
