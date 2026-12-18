"use client";

import { useEffect } from "react";

function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem("curated:reloaded") || 0);
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem("curated:reloaded", String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
}

/**
 * After a new version goes live, a page that was already open can ask for files
 * that no longer exist. Reload once to pick up the new version; otherwise show a way back.
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    `${error?.name} ${error?.message}`
  );

  useEffect(() => {
    if (stale) reloadOnce();
  }, [stale]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
      <p className="font-display text-3xl">Something skipped</p>
      <p className="text-mute">That page hit a snag. Try again, or head back to your feed.</p>
      <div className="flex gap-2">
        <button onClick={() => reset()} className="h-12 rounded-full bg-gold px-5 font-semibold text-ink">
          Try again
        </button>
        <a href="/" className="flex h-12 items-center rounded-full bg-panel px-5 font-semibold">
          Feed
        </a>
      </div>
    </main>
  );
}
