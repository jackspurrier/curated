"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Album } from "@/lib/types";
import { saveLog } from "@/app/actions";
import { useCrate } from "@/components/CrateProvider";
import { BackButton } from "@/components/BackButton";
import { Cover } from "@/components/Cover";
import { StarInput } from "@/components/Stars";
import { QuietSwitch } from "@/components/QuietSwitch";
import { useWall } from "@/components/useWall";

type Card = Album & { by?: string };
const SEEN = "curated:deck-passed";
const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) || "[]");
  } catch {
    return [];
  }
};
const day = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/** One sleeve at a time. Stars if you know it; swipe left if you don't, right to queue it. */
export function Deck({ first, have, username }: { first: Card[]; have: string[]; username: string }) {
  const [start] = useState(first);
  const wall = useWall(start, have);
  const [passed, setPassed] = useState<Set<string> | null>(null);
  const [rated, setRated] = useState(0);
  const [failed, setFailed] = useState("");
  const [quiet, setQuiet] = useState(false);
  useEffect(() => setPassed(new Set(read())), []);
  const list = passed ? wall.albums.filter((a) => !passed.has(a.id)) : [];
  const { more } = wall;
  useEffect(() => {
    if (passed && list.length < 8) more();
  }, [passed, list.length, more]);

  function next(a: Card, remember: boolean) {
    setPassed((s) => new Set(s).add(a.id));
    if (remember)
      try {
        localStorage.setItem(SEEN, JSON.stringify([...read(), a.id].slice(-800)));
      } catch {}
  }
  function rate(a: Card, stars: number) {
    setRated((n) => n + 1);
    setFailed("");
    next(a, false);
    // Saved behind the scenes, so the next sleeve is there straight away.
    saveLog({ albumId: a.id, rating: stars, loved: false, review: "", listenedOn: day(), relisten: false, quiet })
      .then((r) => {
        if ("error" in r && r.error) throw new Error();
      })
      .catch(() => {
        setRated((n) => n - 1);
        setFailed(`${a.title} didn't save. Try it again.`);
        setPassed((s) => {
          const c = new Set(s);
          c.delete(a.id);
          return c;
        });
      });
  }
  const top = list[0];
  return (
    <main className="safe-top px-5 pb-6">
      <div className="flex items-center justify-between">
        <BackButton />
        <Link href={`/u/${username}`} className="mt-3 py-2 text-sm text-mute">
          {rated ? `${rated} rated · see my shelf` : "my shelf"}
        </Link>
      </div>
      <h1 className="mt-1 font-display text-[28px] leading-tight">know this one?</h1>
      {failed && <p className="mt-1 text-sm text-coral">{failed}</p>}
      {top ? (
        <One key={top.id} a={top} under={list[1]} onRate={(s) => rate(top, s)} onPass={() => next(top, true)} />
      ) : (
        <p className="py-24 text-center text-mute">{!passed || wall.loading ? "Pulling some out…" : "That's the lot for now. New ones turn up as the crew rates them."}</p>
      )}
      {top && (
        <div className="mt-4 border-t border-line pt-2">
          <QuietSwitch on={quiet} onChange={setQuiet} hint="For everything you rate in this stack." />
        </div>
      )}
    </main>
  );
}

function One({ a, under, onRate, onPass }: { a: Card; under?: Card; onRate: (s: number) => void; onPass: () => void }) {
  const crate = useCrate(a.id);
  const [x, setX] = useState(0);
  const [gone, setGone] = useState<0 | 1 | -1>(0);
  const [stars, setStars] = useState<number | null>(null);
  const from = useRef<number | null>(null);
  const queued = crate.on.includes("listen");

  function leave(dir: 1 | -1) {
    if (gone) return;
    setGone(dir);
    if (dir === 1 && !queued) crate.toggle("listen");
    setTimeout(onPass, 190);
  }
  return (
    <>
      <div className="relative mx-auto mt-4 aspect-square w-[82%] max-w-[330px]">
        {under && <Cover album={under} className="!absolute inset-0 scale-[.94] opacity-50" />}
        <div
          className="absolute inset-0 touch-pan-y select-none"
          style={{
            transform: gone ? `translateX(${gone * 130}%) rotate(${gone * 14}deg)` : `translateX(${x}px) rotate(${x / 22}deg)`,
            transition: from.current === null ? "transform .2s ease-out" : "none",
          }}
          onPointerDown={(e) => {
            from.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => from.current !== null && setX(e.clientX - from.current)}
          onPointerUp={() => {
            from.current = null;
            if (Math.abs(x) > 90) leave(x > 0 ? 1 : -1);
            else setX(0);
          }}
          onPointerCancel={() => {
            from.current = null;
            setX(0);
          }}
        >
          <Cover album={a} className="pointer-events-none shadow-2xl" />
          {Math.abs(x) > 40 && (
            <span className={`absolute top-4 rounded-full bg-paper px-4 py-2 text-ink ${x > 0 ? "left-4" : "right-4"}`}>{x > 0 ? "queue it" : "don't know it"}</span>
          )}
        </div>
      </div>
      <p className="mt-5 truncate text-center font-display text-[24px] leading-tight">{a.title}</p>
      <p className="truncate text-center text-mute">
        {a.artist}
        {a.by ? ` · ${a.by} rated it` : ""}
      </p>
      <div className="mt-3">
        <StarInput value={stars} onChange={setStars} />
      </div>
      {stars ? (
        <button onClick={() => onRate(stars)} className="mt-3 h-14 w-full rounded-full bg-paper font-medium text-ink">
          Rate it, next
        </button>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={() => leave(-1)} className="h-14 rounded-full border border-line">
            ← don&apos;t know it
          </button>
          <button onClick={() => leave(1)} className="h-14 rounded-full border border-line">
            queue it →
          </button>
        </div>
      )}
    </>
  );
}
