"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Album, Log } from "@/lib/types";
import { saveLog, deleteLog } from "@/app/actions";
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
      });
      if (res?.error) return setError(res.error);
      router.refresh();
      onSaved?.();
      onClose();
    });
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

        <div className="mt-5 flex flex-wrap items-center gap-2">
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
        <div className="h-3" />
      </div>
    </div>
  );
}
