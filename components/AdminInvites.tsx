"use client";

import { useState, useTransition } from "react";
import { decideInvite } from "@/app/actions";
import { Avatar } from "./Avatar";
import { timeAgo } from "@/lib/time";

export type PendingInvite = {
  id: string;
  name: string;
  note: string;
  created_at: string;
  email: string | null;
  proposer: string;
  votes: string[];
};

/** Admin only: proposals waiting for a yes or no, most backed first. */
export function AdminInvites({ items }: { items: PendingInvite[] }) {
  const [list, setList] = useState(items);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  if (list.length === 0) return null;

  function decide(id: string, approve: boolean) {
    setBusy(id);
    start(async () => {
      await decideInvite(id, approve);
      setList((l) => l.filter((x) => x.id !== id));
      setBusy(null);
    });
  }

  return (
    <section className="mx-5 mt-5 rounded-2xl border-[1.5px] border-paper p-4">
      <p className="flex items-center gap-2 text-sm">
        <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-medium text-ink">admin</span>
        <span className="text-mute">
          {list.length} {list.length === 1 ? "invite" : "invites"} to review
        </span>
      </p>
      <ul className="mt-2 divide-y divide-line">
        {list.map((p) => (
          <li key={p.id} className="py-3">
            <div className="flex items-start gap-3">
              <Avatar name={p.name} hue={(p.name.charCodeAt(0) * 37) % 360} size={36} />
              <div className="min-w-0 flex-1">
                <p className="text-[16px]">{p.name}</p>
                <p className="truncate text-sm text-mute">{p.email}</p>
                <p className="text-sm text-mute">
                  proposed by {p.proposer} · {timeAgo(p.created_at)}
                </p>
                {p.note && (
                  <p className="mt-1 text-[15px] text-paper/85">
                    <span className="text-mute">reason · </span>
                    {p.note}
                  </p>
                )}
                <p className="mt-1 text-sm">
                  <span className="tabular-nums">▲ {p.votes.length}</span>
                  {p.votes.length > 0 && <span className="text-mute"> · {p.votes.join(", ")}</span>}
                </p>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={() => decide(p.id, false)} disabled={busy === p.id} className="h-10 flex-1 rounded-full border border-line text-sm">
                Not now
              </button>
              <button onClick={() => decide(p.id, true)} disabled={busy === p.id} className="h-10 flex-1 rounded-full bg-paper text-sm font-medium text-ink">
                {busy === p.id ? "…" : "Let them in"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-mute">Letting someone in adds their email to the invite list. Send them the link and they can sign in.</p>
    </section>
  );
}
