"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Album, Log } from "@/lib/types";
import { saveLog, deleteLog, albumTracks, suggestTags } from "@/app/actions";
import { versus, type Versus } from "@/app/play";
import { ThisOrThat } from "./ThisOrThat";
import { forGenre, themesIn } from "@/lib/themes";
import { QuietSwitch } from "./QuietSwitch";
import { TagPicker } from "./TagPicker";
import { Cover } from "./Cover";
import { StarInput } from "./Stars";
import { MentionField } from "./Mentions";

function localISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export function LogSheet({
  album,
  existing,
  onClose,
  onSaved,
}: {
  album: Album;
  existing?: Log | null;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const today = localISO();
  const yesterday = localISO(new Date(Date.now() - 864e5));
  const [rating, setRating] = useState<number | null>(existing?.rating != null ? Number(existing.rating) : null);
  const [loved, setLoved] = useState(existing?.loved ?? false);
  const [review, setReview] = useState(existing?.review ?? "");
  const [date, setDate] = useState(existing?.listened_on ?? today);
  const [relisten, setRelisten] = useState(existing?.relisten ?? false);
  // Favourite tracks: hidden behind a small link; tap up to three, in order.
  const [tracks, setTracks] = useState<string[]>(existing?.top_tracks ?? []);
  const [showTracks, setShowTracks] = useState(false);
  const [trackList, setTrackList] = useState<string[] | null>(null);
  const [typed, setTyped] = useState("");
  // What got you: the crew's and the liner notes' hints, whatever you're typing, then ones that suit the genre.
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [hints, setHints] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    suggestTags(album.id).then((h) => live && setHints(h)).catch(() => {});
    return () => {
      live = false;
    };
  }, [album.id]);
  const suggested = useMemo(() => [...new Set([...themesIn(review), ...hints, ...forGenre(album.genre)])].slice(0, 9), [review, hints, album.genre]);
  useEffect(() => {
    if (!showTracks || trackList) return;
    albumTracks(album.id).then(setTrackList).catch(() => setTrackList([]));
  }, [showTracks, trackList, album.id]);
  function toggleTrack(t: string) {
    setTracks((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length < 3 ? [...cur, t] : cur));
  }
  // Where it was rated: kept from an earlier save, or picked up (city-level) for a new one. One tap removes it.
  const [place, setPlace] = useState<{ city: string; country: string | null; lat: number | null } | null>(
    existing?.city ? { city: existing.city, country: existing.country ?? null, lat: null } : null
  );
  useEffect(() => {
    if (existing) return;
    let live = true;
    fetch("/api/where")
      .then((r) => r.json())
      .then((w) => live && w.city && setPlace({ city: w.city, country: w.country ?? null, lat: w.lat ?? null }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [existing]);
  const [ask, setAsk] = useState<Versus>(null);
  const [seen, setSeen] = useState(false);
  const [more, setMore] = useState(false);
  const [quiet, setQuiet] = useState(!!existing?.quiet);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  function save() {
    setError("");
    start(async () => {
      const res = await saveLog({
        id: existing?.id,
        albumId: album.id,
        rating,
        loved,
        review,
        listenedOn: date,
        relisten,
        city: place?.city ?? null,
        country: place?.country ?? null,
        lat: place?.lat ?? null,
        topTracks: tracks,
        tags,
        quiet,
      });
      if (res?.error) return setError(res.error);
      // Same stars as something else? Ask which is better, to set the decimals.
      const same = rating ? await versus(album.id).catch(() => null) : null;
      if (same) return setAsk(same);
      finish();
    });
  }

  // Marked it as great live? See if there's a night to add before closing.
  function finish() {
    if (!seen && tags.includes("live") && !existing?.tags?.includes("live")) {
      setAsk(null);
      return setSeen(true);
    }
    router.refresh();
    onSaved?.();
    onClose();
  }

  function remove() {
    if (!existing) return;
    start(async () => {
      await deleteLog(existing.id);
      router.refresh();
      onClose();
    });
  }

  const chip = (active: boolean) =>
    `h-10 rounded-full px-4 text-sm font-medium transition ${active ? "bg-paper text-ink" : "bg-ink text-mute"}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`Rate ${album.title}`}>
      <button aria-label="Close" className="absolute inset-0 animate-fade bg-paper/25 backdrop-blur-sm" onClick={onClose} />
      <div className="safe-bottom relative max-h-[92dvh] w-full max-w-xl animate-rise overflow-y-auto rounded-t-[28px] bg-panel px-5 pt-3">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />

        {seen ? (
          <div className="py-6 text-center">
            <p className="font-display text-[26px] leading-tight">seen {album.artist} live?</p>
            <p className="mt-1 text-mute">Add the night and keep the ticket stub on your shelf.</p>
            <Link href={`/gigs?add=${encodeURIComponent(album.artist)}`} className="mt-6 flex h-14 items-center justify-center rounded-full bg-paper font-medium text-ink">
              Add the gig
            </Link>
            <button onClick={finish} className="mt-1 h-12 w-full text-sm text-mute">
              not yet
            </button>
          </div>
        ) : ask ? (
          <ThisOrThat
            target={album.id}
            first={ask}
            onDone={finish}
          />
        ) : (
        <>
        <div className="flex items-center gap-4">
          <Cover album={album} className="w-20 shadow-xl" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-2xl leading-tight">{album.title}</p>
            <p className="truncate text-mute">
              {album.artist}
              {album.year ? ` · ${album.year}` : ""}
            </p>
          </div>
          <button
            onClick={() => setLoved(!loved)}
            aria-pressed={loved}
            aria-label={loved ? "Loved" : "Love this album"}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-ink"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" className={loved ? "animate-pop" : ""} aria-hidden>
              <path
                d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.9 4.5 7.3 4.5c2 0 3.5 1.1 4.7 2.7 1.2-1.6 2.7-2.7 4.7-2.7 3.4 0 5.7 3.3 4.5 6.7-1.7 4.7-9.2 9.3-9.2 9.3z"
                fill={loved ? "#d6402f" : "none"}
                stroke={loved ? "#d6402f" : "#8a857c"}
                strokeWidth="1.8"
              />
            </svg>
          </button>
        </div>

        <div className="mt-6">
          <StarInput value={rating} onChange={setRating} />
        </div>

        <div className="mt-5">
          <TagPicker value={tags} onChange={setTags} suggested={suggested} />
        </div>

        <label htmlFor="review" className="sr-only">
          Review
        </label>
        <div className="mt-5 flex">
          <MentionField
            multiline
            id="review"
            value={review}
            onChange={setReview}
            placeholder="What stuck with you? Type @ to tag a curator (optional)"
            rows={3}
            className="w-full resize-none rounded-2xl border border-line bg-ink p-4 text-paper placeholder:text-mute/70 focus:border-gold focus:outline-none"
          />
        </div>

        {!showTracks ? (
          <button onClick={() => setShowTracks(true)} className="mt-3 text-sm text-mute underline-offset-2 hover:underline">
            {tracks.length ? `♫ ${tracks.map((t, i) => `${i + 1}. ${t}`).join("  ")} · edit` : "+ favourite tracks"}
          </button>
        ) : (
          <div className="mt-4 rounded-2xl border border-line p-3">
            <div className="flex items-baseline justify-between">
              <p className="text-sm text-mute">favourite tracks · tap up to three, in order</p>
              <button onClick={() => setShowTracks(false)} className="text-sm text-mute">
                done
              </button>
            </div>
            {trackList === null ? (
              <p className="py-3 text-sm text-mute">Loading tracks…</p>
            ) : trackList.length > 0 ? (
              <ul className="mt-2 max-h-56 overflow-y-auto">
                {trackList.map((t, i) => {
                  const n = tracks.indexOf(t);
                  return (
                    <li key={`${i}-${t}`}>
                      <button onClick={() => toggleTrack(t)} aria-pressed={n >= 0} className="flex w-full items-center gap-3 py-2 text-left text-[15px]">
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs tabular-nums ${n >= 0 ? "bg-paper text-ink" : "text-mute"}`}>
                          {n >= 0 ? n + 1 : i + 1}
                        </span>
                        <span className={`min-w-0 flex-1 truncate ${n >= 0 ? "" : "text-paper/80"}`}>{t}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.trim()) toggleTrack(typed.trim());
                  setTyped("");
                }}
              >
                <label htmlFor="track" className="sr-only">
                  Track name
                </label>
                <input
                  id="track"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={tracks.length >= 3 ? "Three picked" : "Type a track name"}
                  disabled={tracks.length >= 3}
                  className="h-10 min-w-0 flex-1 rounded-full border border-line bg-ink px-4 text-[15px] focus:border-paper focus:outline-none"
                />
                <button className="h-10 rounded-full border border-line px-4 text-sm">add</button>
              </form>
            )}
            {tracks.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tracks.map((t, i) => (
                  <button key={t} onClick={() => toggleTrack(t)} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-paper px-3 text-sm text-ink" aria-label={`Remove ${t}`}>
                    {i + 1}. <span className="max-w-[10rem] truncate">{t}</span> <span aria-hidden className="opacity-60">✕</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <button onClick={() => setMore(!more)} aria-expanded={more} className="mt-1 block py-2 text-sm text-mute">
          {[date === today ? "today" : date === yesterday ? "yesterday" : new Date(date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), place && `in ${place.city}`, relisten && "relisten"].filter(Boolean).join(" · ")}
          {more ? " · fold away" : " · change"}
        </button>
        {more && (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button className={chip(date === today)} onClick={() => setDate(today)}>
            Today
          </button>
          <button className={chip(date === yesterday)} onClick={() => setDate(yesterday)}>
            Yesterday
          </button>
          <label className={`${chip(date !== today && date !== yesterday)} relative flex items-center`}>
            {date !== today && date !== yesterday ? new Date(date + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "Pick date"}
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="absolute inset-0 opacity-0"
              aria-label="Date listened"
            />
          </label>
          <button className={chip(relisten)} onClick={() => setRelisten(!relisten)} aria-pressed={relisten}>
            ↻ Relisten
          </button>
          {place && (
            <button className={`${chip(true)} inline-flex items-center gap-1.5`} onClick={() => setPlace(null)} aria-label={`Rated in ${place.city}. Tap to leave the place off.`}>
              in {place.city} <span aria-hidden className="opacity-60">✕</span>
            </button>
          )}
        </div>
        )}

        <div className="mt-1 border-t border-line pt-1.5">
          <QuietSwitch on={quiet} onChange={setQuiet} hint="Still on your shelf and the album page." />
        </div>

        {error && <p className="mt-2 text-sm text-coral">{error}</p>}

        <button
          onClick={save}
          disabled={pending}
          className="mt-4 h-14 w-full rounded-2xl bg-gold font-semibold text-ink transition active:scale-[.98] disabled:opacity-60"
        >
          {pending ? "Saving…" : existing ? "Save changes" : "Rate it"}
        </button>
        {existing && (
          <button onClick={remove} disabled={pending} className="mt-2 h-12 w-full text-sm text-coral">
            Delete this entry
          </button>
        )}
        </>
        )}
        <div className="h-3" />
      </div>
    </div>
  );
}
