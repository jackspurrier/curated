"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ROUNDS, type Side } from "@/lib/clash";
import type { Clash } from "@/lib/rounds";
import { agreeClash, dropClash, voteClash } from "@/app/play";
import { Avatar } from "@/components/Avatar";
import { Cover } from "@/components/Cover";
import { OG } from "@/components/OG";
import { ShareButton } from "@/components/ShareButton";

export type Vote = {
  user_id: string;
  pick: Side;
  rounds: Record<string, Side>;
  take: string;
  profiles: { username: string; display_name: string; hue: number; og?: boolean; resident?: boolean; vip?: boolean; };
  yes: number;
  no: number;
  mine: boolean | null;
};

export function ClashBoard({ clash, votes, meId, over }: { clash: Clash; votes: Vote[]; meId: string; over: boolean }) {
  const router = useRouter();
  const my = votes.find((v) => v.user_id === meId);
  const [editing, setEditing] = useState(!my && !over);
  const [rounds, setRounds] = useState<Record<string, Side>>(my?.rounds ?? {});
  const [pick, setPick] = useState<Side | null>(my?.pick ?? null);
  const [take, setTake] = useState(my?.take ?? "");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const sides = { a: clash.a, b: clash.b };
  const n = { a: votes.filter((v) => v.pick === "a").length, b: votes.filter((v) => v.pick === "b").length };

  function save() {
    if (!pick) return setError("Pick an overall winner first.");
    setError("");
    start(async () => {
      const r = await voteClash(clash.id, pick, rounds, take);
      if ("error" in r && r.error) return setError(r.error);
      setEditing(false);
      router.refresh();
    });
  }
  const choice = (label: string, value: Side | undefined | null, set: (s: Side) => void, big = false) => (
    <div>
      <p className={big ? "font-display text-[22px]" : "text-sm text-mute"}>{label}</p>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {(["a", "b"] as const).map((s) => (
          <button
            key={s}
            aria-pressed={value === s}
            onClick={() => set(s)}
            className={`${big ? "h-14" : "h-11"} truncate rounded-full border px-4 text-[15px] ${value === s ? "border-paper bg-paper text-ink" : "border-line bg-panel"}`}
          >
            {sides[s].title}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="px-5">
      <div className="mt-5 grid grid-cols-2 gap-3">
        {(["a", "b"] as const).map((s) => (
          <Link key={s} href={`/album/${sides[s].id}`} className="min-w-0">
            <Cover album={sides[s]} className={`shadow-lg ${!editing && n.a !== n.b && n[s] < n[s === "a" ? "b" : "a"] ? "opacity-50" : ""}`} />
            <span className="mt-2 line-clamp-2 block font-medium leading-tight">{sides[s].title}</span>
            <span className="block truncate text-sm text-mute">{sides[s].artist}</span>
          </Link>
        ))}
      </div>

      {editing ? (
        <div className="mt-6 space-y-4">
          {votes.length > 0 && !my && <p className="rounded-2xl bg-panel px-4 py-3 text-sm text-mute">{votes.length} {votes.length === 1 ? "curator has" : "curators have"} voted. You&apos;ll see how once you do.</p>}
          {ROUNDS.map((r) => (
            <div key={r.k}>{choice(r.label, rounds[r.k], (s) => setRounds({ ...rounds, [r.k]: s }))}</div>
          ))}
          <div className="border-t border-line pt-4">{choice("and the winner is", pick, setPick, true)}</div>
          <label htmlFor="take" className="sr-only">
            Your take
          </label>
          <textarea id="take" value={take} onChange={(e) => setTake(e.target.value)} maxLength={280} rows={2} placeholder="Make your case (optional)" className="w-full resize-none rounded-2xl border border-line bg-panel p-4 focus:border-paper focus:outline-none" />
          {error && <p className="text-sm text-coral">{error}</p>}
          <button onClick={save} disabled={busy} className="h-14 w-full rounded-full bg-paper font-medium text-ink disabled:opacity-60">
            {busy ? "Saving…" : my ? "Change my vote" : "Cast my vote"}
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-3">
            {[{ k: "", label: "overall" }, ...ROUNDS].map((r) => {
              const of = (s: Side) => (r.k ? votes.filter((v) => v.rounds[r.k] === s).length : n[s]);
              const [a, b] = [of("a"), of("b")];
              return (
                <div key={r.k || "all"}>
                  <div className="flex items-baseline justify-between text-sm tabular-nums">
                    <span className={a > b ? "" : "text-mute"}>{a}</span>
                    <span className={r.k ? "text-mute" : "font-display text-lg"}>{r.label}</span>
                    <span className={b > a ? "" : "text-mute"}>{b}</span>
                  </div>
                  <div className={`mt-1 flex gap-[3px] ${r.k ? "h-1.5" : "h-3"}`} aria-hidden>
                    <span className={a >= b && a ? "bg-paper" : "bg-paper/25"} style={{ flex: a + b ? a || 0.04 : 1 }} />
                    <span className={b >= a && b ? "bg-paper" : "bg-paper/25"} style={{ flex: a + b ? b || 0.04 : 1 }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 flex gap-2">
            {!over && (
              <button onClick={() => setEditing(true)} className="h-11 rounded-full border border-line px-4 text-sm">
                {my ? "change my vote" : "vote"}
              </button>
            )}
            {clash.created_by === meId && votes.every((v) => v.user_id === meId) && (
              <button onClick={() => start(async () => (await dropClash(clash.id), router.replace("/clash")))} className="h-11 rounded-full border border-line px-4 text-sm text-coral">
                delete clash
              </button>
            )}
          </div>

          <h2 className="mt-8 font-display text-[22px]">who said what</h2>
          {votes.length === 0 && <p className="text-sm text-mute">No votes yet.</p>}
          <ul className="mt-2 space-y-2.5">
            {votes.map((v) => (
              <Voice key={v.user_id} v={v} title={sides[v.pick].title} clashId={clash.id} mine={v.user_id === meId} />
            ))}
          </ul>
          <ShareButton title="Clash on curated" text={`${clash.a.title} v ${clash.b.title}: who takes it?`} url={`/clash/${clash.id}`} label="Share this clash" />
        </>
      )}
    </div>
  );
}

function Voice({ v, title, clashId, mine }: { v: Vote; title: string; clashId: string; mine: boolean }) {
  const [on, setOn] = useState<boolean | null>(v.mine);
  const count = (side: boolean) => (side ? v.yes : v.no) - (v.mine === side ? 1 : 0) + (on === side ? 1 : 0);
  function tap(side: boolean) {
    const next = on === side ? null : side;
    setOn(next);
    agreeClash(clashId, v.user_id, next).catch(() => setOn(v.mine));
  }
  return (
    <li className="rounded-3xl bg-panel p-4">
      <div className="flex items-center gap-2.5">
        <Avatar name={v.profiles.display_name} hue={v.profiles.hue} size={32} />
        <p className="min-w-0 flex-1 text-[15px] leading-tight">
          <Link href={`/u/${v.profiles.username}`} className="font-medium">
            {v.profiles.display_name}
          </Link>
          <OG on={v.profiles.og} resident={v.profiles.resident} vip={v.profiles.vip} />
          <span className="block truncate text-sm text-mute">went with {title}</span>
        </p>
      </div>
      {v.take && <p className="mt-2 whitespace-pre-line text-[15px] leading-snug">{v.take}</p>}
      <div className="mt-3 flex gap-2">
        {([true, false] as const).map((side) => (
          <button
            key={String(side)}
            disabled={mine}
            aria-pressed={on === side}
            onClick={() => tap(side)}
            className={`h-10 rounded-full border px-4 text-sm tabular-nums ${on === side ? "border-paper bg-paper text-ink" : "border-line"} ${mine ? "text-mute" : ""}`}
          >
            {side ? "agree" : "disagree"} {count(side) || ""}
          </button>
        ))}
      </div>
    </li>
  );
}
