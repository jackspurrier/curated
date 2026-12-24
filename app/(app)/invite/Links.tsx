"use client";

import { useState } from "react";

export type LinkRow = { code: string; claimed_at: string | null; used: boolean; joined: string | null };

export function Links({ rows }: { rows: LinkRow[] }) {
  const [copied, setCopied] = useState("");
  async function send(code: string) {
    const url = `${window.location.origin}/join/${code}`;
    const text = "Come and rate albums with us on curated. This link's just for you:";
    if (navigator.share) return void navigator.share({ text, url }).catch(() => {});
    await navigator.clipboard?.writeText(`${text} ${url}`).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(""), 1800);
  }
  return (
    <ul className="mt-5 space-y-2">
      {rows.map((r, i) => (
        <li key={r.code} className="flex min-h-[64px] items-center justify-between gap-3 rounded-2xl bg-panel px-4 py-3">
          <span className="text-[15px]">
            {r.used ? (r.joined ? `${r.joined} joined` : "Used") : `Invite ${i + 1}`}
            <span className="block text-sm text-mute">{r.used ? "with this one" : r.claimed_at ? "opened, not signed in yet" : "good for one friend"}</span>
          </span>
          {!r.used && (
            <button onClick={() => send(r.code)} className="h-11 shrink-0 rounded-full bg-paper px-5 text-[15px] font-medium text-ink">
              {copied === r.code ? "Copied" : "Send"}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
