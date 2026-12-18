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

export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => {
    // Often a stale page after an update: reload (at most once every 30s).
    reloadOnce();
  }, [error]);
  return (
    <html lang="en">
      <body style={{ background: "#f6f4f0", color: "#151515", fontFamily: "Helvetica, Arial, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0 }}>
        <a href="/" style={{ color: "#151515" }}>reload curated</a>
      </body>
    </html>
  );
}
