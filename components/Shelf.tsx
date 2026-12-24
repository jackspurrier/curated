"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Album, Log } from "@/lib/types";
import { shelfVoices, type ShelfVoice } from "@/app/actions";
import { Avatar } from "./Avatar";
import { Cover } from "./Cover";
import { LogSheet } from "./LogSheet";
import { label as themeLabel, themesOf } from "@/lib/themes";
import { Medals } from "./Medals";
import { OG } from "./OG";
import { Portal } from "./Portal";
import { SaveMenu } from "./SaveMenu";
import { Score } from "./Stars";

export type ShelfItem = { album: Album; log: Log | null; own: boolean };

type Facet = { key: string; label: string; options: { v: string; label: string }[]; test: (i: ShelfItem, v: string) => boolean };

const SIZE = 214; // sleeve
const THICK = 11; // spine
const PITCH = 28; // how far you swipe to move on one record
const STEP = 14; // how closely the records are packed
const GAP = 112; // room either side of the record facing you
const TILT = 86;
const AROUND = 12; // how many to draw each side

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

function facets(items: ShelfItem[], birthYear: number | null): Facet[] {
  const count = <T,>(xs: (T | null | undefined)[]) => {
    const m = new Map<T, number>();
    for (const x of xs) if (x != null && x !== "") m.set(x as T, (m.get(x as T) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  };
  const year = (i: ShelfItem) => (i.log ? i.log.listened_on.slice(0, 4) : null);
  const age = (i: ShelfItem) => (birthYear && i.log ? String(Number(year(i)) - birthYear) : null);
  const decade = (i: ShelfItem) => (i.album.year ? String(Math.floor(i.album.year / 10) * 10) : null);
  const all: Facet[] = [
    {
      key: "theme",
      label: "goes for",
      options: count(items.flatMap((i) => (i.log ? [...themesOf(i.log).keys()] : []))).slice(0, 14).map((v) => ({ v, label: themeLabel(v) })),
      test: (i, v) => !!i.log && themesOf(i.log).has(v),
    },
    { key: "genre", label: "genre", options: count(items.map((i) => i.album.genre)).map((v) => ({ v, label: v })), test: (i, v) => i.album.genre === v },
    {
      key: "stars",
      label: "stars",
      options: ["5", "4", "3", "0"]
        .filter((v) => items.some((i) => Math.floor(Number(i.log?.rating ?? -1)) === Number(v) || (v === "0" && i.log?.rating != null && Number(i.log.rating) < 3)))
        .map((v) => ({ v, label: v === "5" ? "★ 5" : v === "0" ? "under 3" : `★ ${v}–${v}.5` })),
      test: (i, v) => i.log?.rating != null && (v === "0" ? Number(i.log.rating) < 3 : Math.floor(Number(i.log.rating)) === Number(v)),
    },
    { key: "decade", label: "era", options: count(items.map(decade)).sort().map((v) => ({ v, label: `${v}s` })), test: (i, v) => decade(i) === v },
    { key: "year", label: "year rated", options: count(items.map(year)).sort().reverse().map((v) => ({ v, label: v })), test: (i, v) => year(i) === v },
    { key: "season", label: "season", options: count(items.map((i) => i.log?.season)).map((v) => ({ v, label: v })), test: (i, v) => i.log?.season === v },
    { key: "place", label: "place", options: count(items.map((i) => i.log?.city)).slice(0, 10).map((v) => ({ v, label: v })), test: (i, v) => i.log?.city === v },
    { key: "age", label: "your age", options: count(items.map(age)).sort().reverse().map((v) => ({ v, label: `at ${v}` })), test: (i, v) => age(i) === v },
  ];
  return all.filter((f) => f.options.length > 1);
}

/**
 * Someone's records, standing up. Flick through them, filter them, pull one out.
 * A plain scroller sits on top of the 3D stage, so it moves like any other list on the phone.
 */
export function Shelf({ items, isMe, ownerId, ownerName, birthYear }: { items: ShelfItem[]; isMe: boolean; ownerId: string; ownerName: string; birthYear: number | null }) {
  const [view, setView] = useState<"shelf" | "list">("shelf");
  const [own, setOwn] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<"recent" | "best">("recent");
  const [openFacet, setOpenFacet] = useState<string | null>(null);
  const [pulled, setPulled] = useState<ShelfItem | null>(null);

  const all = useMemo(() => facets(items, birthYear), [items, birthYear]);
  const shown = useMemo(
() => {
      const kept = items.filter((i) => (!own || i.own) && all.every((f) => !picked[f.key] || f.test(i, picked[f.key])));
      const pts = (i: ShelfItem) => Number(i.log?.score ?? i.log?.rating ?? -1);
      return sort === "best" ? kept.sort((a, b) => pts(b) - pts(a)) : kept;
    },
    [items, own, picked, all, sort]
  );
  const facet = all.find((f) => f.key === openFacet);
  const filtering = own || Object.keys(picked).length > 0;
  const chip = (on: boolean) => `flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3.5 text-sm ${on ? "bg-paper text-ink" : "border border-line text-paper/80"}`;

  return (
    <section>
      <div className="flex items-center justify-between px-5">
        <p className="text-sm text-mute">
          <span className="tabular-nums text-paper">{shown.length}</span> {shown.length === 1 ? "record" : "records"}
          {filtering && ` of ${items.length}`}
        </p>
        <button onClick={() => setView(view === "shelf" ? "list" : "shelf")} className="h-9 px-1 text-sm text-mute">
          {view === "shelf" ? "see as a list" : "back to the shelf"}
        </button>
      </div>

      {shown.length === 0 ? (
        <p className="mx-5 my-6 rounded-2xl bg-panel p-5 text-paper/85">
          {own ? `No records marked as owned${isMe ? ". Tap the crate on any album, then “I own this on vinyl”." : " yet."}` : "Nothing matches those filters."}
        </p>
      ) : view === "shelf" ? (
        <Stage key={shown.map((i) => i.album.id).join()} items={shown} onPull={setPulled} />
      ) : (
        <ul className="mt-2">
          {shown.map((i) => (
            <li key={i.album.id}>
              <button onClick={() => setPulled(i)} className="flex w-full items-center gap-3 px-5 py-2.5 text-left active:bg-panel">
                <Cover album={i.album} className="w-14 shrink-0" thumb />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{i.album.title}</span>
                  <span className="block truncate text-sm text-mute">
                    {i.album.artist}
                    {i.own && " · owned"}
                  </span>
                </span>
                {i.log?.rating != null && <Score log={i.log} size={13} />}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto px-5 pb-1" aria-label="Filter the shelf">
        {filtering && (
          <button
            onClick={() => {
              setOwn(false);
              setPicked({});
              setOpenFacet(null);
            }}
            className={chip(false)}
          >
            clear ✕
          </button>
        )}
        <button onClick={() => setSort(sort === "best" ? "recent" : "best")} aria-pressed={sort === "best"} className={chip(sort === "best")}>
          best first
        </button>
        <button onClick={() => setOwn(!own)} aria-pressed={own} className={chip(own)}>
          on vinyl
        </button>
        {all.map((f) => {
          const v = picked[f.key];
          return (
            <button key={f.key} onClick={() => setOpenFacet(openFacet === f.key ? null : f.key)} aria-expanded={openFacet === f.key} className={chip(!!v)}>
              {v ? f.options.find((o) => o.v === v)?.label : f.label} <span aria-hidden className="text-[10px] opacity-60">{openFacet === f.key ? "▲" : "▼"}</span>
            </button>
          );
        })}
      </div>
      {facet && (
        <div className="no-scrollbar mt-1.5 flex animate-fade gap-1.5 overflow-x-auto px-5 pb-1" role="group" aria-label={facet.label}>
          {facet.options.map((o) => (
            <button
              key={o.v}
              aria-pressed={picked[facet.key] === o.v}
              onClick={() =>
                setPicked((p) => {
                  const next = { ...p };
                  if (next[facet.key] === o.v) delete next[facet.key];
                  else next[facet.key] = o.v;
                  return next;
                })
              }
              className={chip(picked[facet.key] === o.v)}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      {pulled && (
        <Portal>
          <Pulled item={pulled} isMe={isMe} ownerId={ownerId} ownerName={ownerName} onClose={() => setPulled(null)} />
        </Portal>
      )}
    </section>
  );
}

function Stage({ items, onPull }: { items: ShelfItem[]; onPull: (i: ShelfItem) => void }) {
  const start = Math.min(items.length - 1, 2);
  const [mid, setMid] = useState(start);
  const scroller = useRef<HTMLDivElement>(null);
  const sleeves = useRef(new Map<number, HTMLDivElement>());
  const frame = useRef(0);

  // Place every drawn sleeve from the scroll position: the middle one faces you, the rest fan away.
  const place = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const at = el.scrollLeft / PITCH;
    for (const [i, node] of sleeves.current) {
      const d = i - at;
      const near = Math.max(-1, Math.min(1, d));
      const x = d * STEP + near * GAP;
      node.style.transform = `translate3d(${x}px,0,${-Math.abs(near) * 90}px) rotateY(${-near * TILT}deg)`;
      // The record edges out of its sleeve as it turns to face you.
      node.style.setProperty("--out", String(1 - Math.abs(near)));
      node.style.zIndex = String(100 - Math.round(Math.abs(d) * 2));
    }
    const m = Math.max(0, Math.min(items.length - 1, Math.round(at)));
    setMid((cur) => (cur === m ? cur : m));
  }, [items.length]);

  useIso(() => {
    if (scroller.current) scroller.current.scrollLeft = start * PITCH;
    place();
    return () => cancelAnimationFrame(frame.current);
  }, []);
  useIso(place, [mid, place]);

  const go = (i: number) => scroller.current?.scrollTo({ left: Math.max(0, Math.min(items.length - 1, i)) * PITCH, behavior: "smooth" });

  // Work out which record is under a tap; the middle one comes out, others come forward.
  function tap(e: React.MouseEvent) {
    const r = scroller.current!.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    if (Math.abs(x) < SIZE / 2 - 8) return onPull(items[mid]);
    const steps = Math.max(1, Math.round((Math.abs(x) - GAP) / STEP));
    go(mid + Math.sign(x) * steps);
  }

  const cur = items[mid];
  const drawn = items.map((it, i) => [it, i] as const).filter(([, i]) => Math.abs(i - mid) <= AROUND);

  return (
    <div>
      <div className="relative h-[268px] overflow-hidden">
        <div className="pointer-events-none absolute inset-0" style={{ perspective: 760 }} aria-hidden>
          <div className="absolute left-1/2 top-[20px]" style={{ transformStyle: "preserve-3d" }}>
            {drawn.map(([it, i]) => (
              <div
                key={it.album.id}
                ref={(n) => {
                  if (n) sleeves.current.set(i, n);
                  else sleeves.current.delete(i);
                }}
                className="absolute will-change-transform"
                style={{ width: SIZE, height: SIZE, left: -SIZE / 2, transformStyle: "preserve-3d" }}
              >
                <Sleeve3D item={it} />
              </div>
            ))}
          </div>
        </div>
        <div
          ref={scroller}
          onScroll={() => {
            cancelAnimationFrame(frame.current);
            frame.current = requestAnimationFrame(place);
          }}
          onClick={tap}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") e.preventDefault(), go(mid + 1);
            if (e.key === "ArrowLeft") e.preventDefault(), go(mid - 1);
            if (e.key === "Enter" || e.key === " ") e.preventDefault(), onPull(cur);
          }}
          tabIndex={0}
          role="listbox"
          aria-label="Records. Swipe or use the arrow keys, then tap to pull one out."
          className="no-scrollbar absolute inset-0 snap-x snap-mandatory overflow-x-auto overflow-y-hidden focus-visible:outline-offset-[-4px]"
          style={{ zIndex: 200 }}
        >
          <div className="flex h-full" style={{ width: `calc(100% + ${(items.length - 1) * PITCH}px)`, paddingLeft: `calc(50% - ${PITCH / 2}px)` }}>
            {items.map((it, i) => (
              <span key={it.album.id} role="option" aria-selected={i === mid} aria-label={`${it.album.title} by ${it.album.artist}`} className="h-full shrink-0 snap-center" style={{ width: PITCH }} />
            ))}
          </div>
        </div>
      </div>
      <button onClick={() => onPull(cur)} className="mx-auto block w-full max-w-[320px] px-5 text-center">
        <span className="block truncate font-display text-[20px] leading-tight">{cur.album.title}</span>
        <span className="mt-0.5 block truncate text-sm text-mute">
          {cur.album.artist}
          {cur.album.year ? ` · ${cur.album.year}` : ""}
          {cur.own ? " · on vinyl" : ""}
        </span>
      </button>
    </div>
  );
}

/** A box: the front cover, and a spine on each side that carries the artwork's edge round the corner. */
function Sleeve3D({ item }: { item: ShelfItem }) {
  const a = item.album;
  const art = a.artwork_url?.replace(/\/\d+x\d+bb\./, "/400x400bb.").replace(/\/front-500$/, "/front-250");
  const spine = (side: "left" | "right"): React.CSSProperties => ({
    position: "absolute",
    top: 0,
    width: THICK,
    height: SIZE,
    [side]: -THICK / 2,
    transform: `rotateY(${side === "left" ? -90 : 90}deg)`,
    backgroundColor: "#24211d",
    backgroundImage: art ? `linear-gradient(90deg,rgba(255,255,255,.22),transparent 14%,transparent 82%,rgba(0,0,0,.4)),linear-gradient(rgba(12,11,10,.66),rgba(12,11,10,.66)),url("${art}")` : undefined,
    backgroundSize: `auto, auto, ${SIZE}px ${SIZE}px`,
    backgroundPosition: side === "left" ? "left center" : "right center",
  });
  const label = (
    <span className="flex h-full w-full items-center justify-between overflow-hidden py-2.5 text-[9.5px] leading-none tracking-[.01em] text-white" style={{ writingMode: "vertical-rl" }}>
      <span className="truncate font-medium">
        {a.artist} · {a.title}
      </span>
      {item.log?.rating != null && <span className="shrink-0 pt-2 tabular-nums opacity-80">{Number(item.log.score ?? item.log.rating).toFixed(2)}</span>}
    </span>
  );
  return (
    <>
      <div
        className="absolute inset-[5px] rounded-full"
        style={{
          transform: "translateX(calc(var(--out, 0) * 20px))",
          opacity: "var(--out, 0)",
          background: "repeating-radial-gradient(circle, #161616 0 2px, #242424 2px 3px)",
        }}
      />
      <div className="absolute inset-0 overflow-hidden bg-panel shadow-[0_12px_18px_-12px_rgba(0,0,0,.45)]" style={{ transform: `translateZ(${THICK / 2}px)`, backfaceVisibility: "hidden" }}>
        {art ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art} alt="" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <span className="flex h-full items-center justify-center bg-paper p-4 text-center font-display text-lg text-ink">{a.title}</span>
        )}
      </div>
      <div style={spine("left")}>{label}</div>
      <div style={spine("right")}>{label}</div>
    </>
  );
}

/** A record pulled off the shelf: the album, what its owner said, then everyone else. */
function Pulled({ item, isMe, ownerId, ownerName, onClose }: { item: ShelfItem; isMe: boolean; ownerId: string; ownerName: string; onClose: () => void }) {
  const { album: a, log } = item;
  const [voices, setVoices] = useState<ShelfVoice[] | null>(null);
  const [rating, setRating] = useState(false);
  const first = ownerName.split(" ")[0];

  useEffect(() => {
    let live = true;
    shelfVoices(a.id, ownerId)
      .then((v) => live && setVoices(v))
      .catch(() => live && setVoices([]));
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      live = false;
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
  }, [a.id, ownerId, onClose]);

  if (rating) return <LogSheet album={a} existing={log} onClose={onClose} />;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={a.title}>
      <button aria-label="Put it back" className="absolute inset-0 animate-fade bg-paper/30 backdrop-blur-sm" onClick={onClose} />
      <div className="safe-bottom relative max-h-[92dvh] w-full max-w-xl animate-rise overflow-y-auto rounded-t-[20px] bg-panel px-5 pt-3">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />

        {/* the record slides out from behind its sleeve */}
        <div className="relative mx-auto h-[200px] w-[290px]">
          <div className="absolute left-0 top-0 h-[200px] w-[200px] animate-[slideout_.7s_.15s_cubic-bezier(.2,.8,.2,1)_both] rounded-full bg-[#141414]" aria-hidden>
            <span className="absolute inset-[14px] rounded-full border border-white/10" />
            <span className="absolute inset-[34px] rounded-full border border-white/10" />
            <span className="absolute inset-[66px] overflow-hidden rounded-full bg-line">
              <Cover album={a} rounded="rounded-full" thumb />
            </span>
            <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-panel" />
          </div>
          <Cover album={a} className="relative w-[200px] shadow-[0_16px_30px_-14px_rgba(0,0,0,.5)]" />
        </div>

        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-[26px] leading-[1.08]">{a.title}</p>
            <p className="mt-1 text-paper/80">{a.artist}</p>
            <p className="text-sm text-mute">{[a.kind, a.year, a.genre, item.own ? "on vinyl" : null].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="pt-1">
            <SaveMenu small albumId={a.id} title={a.title} artist={a.artist} />
          </div>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-mute">{isMe ? "you said" : `${first} said`}</p>
            {isMe && (
              <button onClick={() => setRating(true)} className="h-8 text-sm underline underline-offset-2">
                {log ? "edit" : "rate it"}
              </button>
            )}
          </div>
          {log ? (
            <Link href={`/review/${log.id}`} className="block">
              <span className="flex items-center gap-2">
                <Score log={log} size={18} />
                {log.loved && <span className="text-coral">♥</span>}
                <span className="text-xs text-mute">
                  {[new Date(log.listened_on + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), log.city].filter(Boolean).join(" · ")}
                </span>
              </span>
              {log.review && <span className="mt-2 block whitespace-pre-line text-[16px] leading-relaxed">{log.review}</span>}
              {!!log.tags?.length && <span className="mt-2 block text-sm text-mute">got {isMe ? "you" : "them"}: {log.tags.map(themeLabel).join(", ")}</span>}
              <Medals tracks={log.top_tracks} className="mt-3" />
            </Link>
          ) : (
            <p className="text-paper/80">{isMe ? "On your shelf, not rated yet." : "On the shelf, not rated yet."}</p>
          )}
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-sm text-mute">what others said</p>
          {voices === null ? (
            <p className="py-2 text-sm text-mute">Asking around…</p>
          ) : voices.length === 0 ? (
            <p className="py-1 text-paper/80">No one else has rated it yet.</p>
          ) : (
            <ul className="mt-1">
              {voices.map((v) => (
                <li key={v.id}>
                  <Link href={`/review/${v.id}`} className="flex gap-3 py-2.5">
                    <Avatar name={v.profiles.display_name} hue={v.profiles.hue} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-sm">
                        <span className="font-medium">
                          {v.profiles.display_name}
                          <OG on={v.profiles.og} resident={v.profiles.resident} vip={v.profiles.vip} />
                        </span>
                        <Score log={v} size={12} />
                      </span>
                      {v.review && <span className="mt-0.5 line-clamp-4 block text-[15px] leading-snug text-paper/90">{v.review}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Link href={`/album/${a.id}`} className="mt-4 flex h-14 w-full items-center justify-center rounded-full bg-paper font-medium text-ink">
          Liner notes & more
        </Link>
        <div className="h-3" />
      </div>
    </div>
  );
}
