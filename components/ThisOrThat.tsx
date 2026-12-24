"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pickBetter, versus, type Versus, type VersusAlbum } from "@/app/play";
import { pairKey } from "@/lib/score";
import { Cover } from "./Cover";

/**
 * Two records on the same stars: tap the better one and the decimals move.
 * With a target it asks about one record a few times; without, it keeps dealing pairs from the shelf.
 */
export function ThisOrThat({ target = null, first, onDone }: { target?: string | null; first?: Versus; onDone: () => void }) {
  const router = useRouter();
  const [pair, setPair] = useState<Versus | undefined>(first);
  const [won, setWon] = useState<{ id: string; scores: Record<string, number> } | null>(null);
  const [done, setDone] = useState(0);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const skipped = useRef<string[]>([]);
  const limit = target ? 3 : Infinity;

  useEffect(() => {
    if (first !== undefined) return;
    let live = true;
    versus(target).then((v) => live && setPair(v)).catch(() => live && setPair(null));
    return () => {
      live = false;
    };
  }, [first, target]);

  function finish() {
    router.refresh();
    onDone();
  }

  function pick(w: VersusAlbum, l: VersusAlbum) {
    if (busy || won) return;
    setError("");
    navigator.vibrate?.(6);
    start(async () => {
      const res = await pickBetter(w.id, l.id, target, skipped.current).catch(() => ({ error: "That didn't save. Try again." }));
      if ("error" in res) return setError(res.error);
      setWon({ id: w.id, scores: { [w.id]: res.winner, [l.id]: res.loser } });
      setDone((n) => n + 1);
      // Let the new scores land before dealing the next pair.
      setTimeout(() => {
        setWon(null);
        setPair(done + 1 >= limit ? null : res.next);
      }, 900);
    });
  }

  function pass() {
    if (!pair || busy || won) return;
    skipped.current.push(pairKey(pair.a.id, pair.b.id));
    start(async () => setPair(await versus(target, skipped.current).catch(() => null)));
  }

  if (pair === undefined) return <p className="py-16 text-center text-mute">Pulling two out…</p>;
  if (!pair)
    return (
      <div className="py-8 text-center">
        <p className="font-display text-[24px]">{done ? "Placed." : "Nothing to settle."}</p>
        <p className="mx-auto mt-1 max-w-[280px] text-sm text-mute">
          {done ? "Your scores have moved to match." : "This works between records you've given the same stars. Rate a few more."}
        </p>
        <button onClick={finish} className="mt-5 h-14 w-full rounded-full bg-paper font-medium text-ink">
          Done
        </button>
      </div>
    );

  return (
    <div>
      <p className="font-display text-[24px] leading-tight">which is better?</p>
      <p className="text-sm text-mute">Same stars, so your pick sets the decimals.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {([[pair.a, pair.b], [pair.b, pair.a]] as const).map(([x, y]) => (
          <button key={x.id} onClick={() => pick(x, y)} disabled={busy || !!won} className={`min-w-0 self-start text-left transition active:scale-[.97] ${won && won.id !== x.id ? "opacity-40" : ""}`}>
            <Cover album={x} className="shadow-lg" />
            <span className="mt-2 line-clamp-2 block font-medium leading-tight">{x.title}</span>
            <span className="block truncate text-sm text-mute">{x.artist}</span>
            <span className="mt-1 block font-display text-[22px] tabular-nums">{(won?.scores[x.id] ?? x.score).toFixed(2)}</span>
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-coral">{error}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={pass} disabled={busy || !!won} className="h-12 rounded-full border border-line text-sm">
          can&apos;t split them
        </button>
        <button onClick={finish} className="h-12 rounded-full border border-line text-sm">
          {done ? "that'll do" : "not now"}
        </button>
      </div>
      <Link href={`/clash/new?a=${encodeURIComponent(pair.a.id)}&b=${encodeURIComponent(pair.b.id)}`} className="mt-1 flex h-12 items-center justify-center text-sm text-mute underline decoration-line underline-offset-4">
        too close? let the others vote
      </Link>
    </div>
  );
}
