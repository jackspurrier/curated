"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { leaveGig, saveGig, type Listing } from "@/app/play";
import { Sheet } from "./Sheet";
import { StarInput } from "./Stars";
import { useFriends } from "./Mentions";
import { Avatar } from "./Avatar";

export type MyGig = { status: "want" | "going" | "went"; rating: number | null; review: string; best_song: string; with_users: string[]; with_names: string[] };
type Known = { id: string; artist: string; venue: string; city: string; on_date: string };

const field = "h-12 w-full rounded-2xl border border-line bg-ink px-4 focus:border-paper focus:outline-none";

/** Add a gig, say you're going, or rate the night afterwards. */
export function GigSheet({ gig, listing, mine, tagged = [], artist = "", today, meId, onClose }: { gig?: Known; listing?: Listing; mine?: MyGig | null; tagged?: string[]; artist?: string; today: string; meId: string; onClose: () => void }) {
  const router = useRouter();
  const known = gig ?? (listing ? { id: "", artist: listing.artist, venue: listing.venue, city: listing.city, on_date: listing.date } : null);
  const [f, setF] = useState({ artist: known?.artist ?? artist, venue: known?.venue ?? "", city: known?.city ?? "", date: known?.on_date ?? "" });
  const past = !!f.date && f.date <= today;
  const [want, setWant] = useState(mine?.status === "want");
  const [rating, setRating] = useState<number | null>(mine?.rating ? Number(mine.rating) : null);
  const [song, setSong] = useState(mine?.best_song ?? "");
  const [review, setReview] = useState(mine?.review ?? "");
  const [crew, setCrew] = useState<string[]>(mine?.with_users ?? tagged);
  const [guests, setGuests] = useState<string[]>(mine?.with_names ?? []);
  const [guest, setGuest] = useState("");
  function addGuest() {
    const n = guest.trim();
    if (n && !guests.includes(n) && guests.length < 12) setGuests([...guests, n]);
    setGuest("");
  }
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const friends = useFriends().filter((x) => x.id !== meId);

  function save() {
    setError("");
    start(async () => {
      const r = await saveGig({
        gigId: gig?.id,
        ...f,
        status: past ? "went" : want ? "want" : "going",
        rating,
        review,
        bestSong: song,
        withUsers: crew,
        // Counts a name still sitting in the box.
        withNames: guest.trim() ? [...guests, guest.trim()] : guests,
        source: listing ? { id: listing.id, url: listing.url } : undefined,
      });
      if ("error" in r && r.error) return setError(r.error);
      router.refresh();
      onClose();
    });
  }

  return (
    <Sheet label="Gig" onClose={onClose}>
      <p className="font-display text-[24px] leading-tight">{known ? known.artist : past ? "a night to remember" : "add a gig"}</p>
      {known ? (
        <p className="text-sm text-mute">
          {[known.venue, known.city].filter(Boolean).join(", ")} · {new Date(known.on_date + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <input aria-label="Artist" placeholder="Who" value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} className={field} />
          <input aria-label="Venue" placeholder="Venue" value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} className={field} />
          <div className="grid grid-cols-2 gap-2">
            <input aria-label="City" placeholder="City" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} className={field} />
            <input aria-label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={field} />
          </div>
        </div>
      )}

      {f.date && (past ? (
        <>
          <div className="mt-5">
            <StarInput value={rating} onChange={setRating} />
          </div>
          <input aria-label="Best song of the night" placeholder="Best song of the night" value={song} onChange={(e) => setSong(e.target.value)} maxLength={120} className={`${field} mt-4`} />
          <textarea aria-label="How was it?" placeholder="How was it? (optional)" value={review} onChange={(e) => setReview(e.target.value)} rows={3} maxLength={2000} className="mt-2 w-full resize-none rounded-2xl border border-line bg-ink p-4 focus:border-paper focus:outline-none" />
        </>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-2">
          {[false, true].map((w) => (
            <button key={String(w)} aria-pressed={want === w} onClick={() => setWant(w)} className={`h-12 rounded-full border text-[15px] ${want === w ? "border-paper bg-paper text-ink" : "border-line"}`}>
              {w ? "up for it" : "I'm going"}
            </button>
          ))}
        </div>
      ))}

      <div className="mt-4">
        <p className="text-sm text-mute">{past ? "who were you with?" : "who with?"}</p>
        {friends.length > 0 && (
          <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
            {friends.map((x) => {
              const on = crew.includes(x.id);
              return (
                <button key={x.id} aria-pressed={on} onClick={() => setCrew(on ? crew.filter((y) => y !== x.id) : [...crew, x.id])} className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full border pl-1 pr-3 text-sm ${on ? "border-paper bg-paper text-ink" : "border-line"}`}>
                  <Avatar name={x.display_name} hue={x.hue} size={28} />
                  {x.display_name.split(" ")[0]}
                </button>
              );
            })}
          </div>
        )}
        {guests.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {guests.map((g) => (
              <button key={g} onClick={() => setGuests(guests.filter((x) => x !== g))} aria-label={`Remove ${g}`} className="h-10 rounded-full bg-paper px-3.5 text-sm text-ink">
                {g} <span aria-hidden className="opacity-60">✕</span>
              </button>
            ))}
          </div>
        )}
        <div className="mt-2 flex gap-2">
          <input
            aria-label="Someone not on curated"
            placeholder="Someone not on curated"
            value={guest}
            maxLength={40}
            onChange={(e) => setGuest(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault(), addGuest();
            }}
            className={`${field} min-w-0 flex-1`}
          />
          <button onClick={addGuest} disabled={!guest.trim()} className="h-12 shrink-0 rounded-full border border-line px-5 text-sm disabled:opacity-40">
            add
          </button>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-coral">{error}</p>}
      <button onClick={save} disabled={busy} className="mt-5 h-14 w-full rounded-full bg-paper font-medium text-ink disabled:opacity-60">
        {busy ? "Saving…" : past ? "I was there" : want ? "Count me interested" : "I'm going"}
      </button>
      {mine && gig && (
        <button
          onClick={() => start(async () => (await leaveGig(gig.id), router.refresh(), onClose()))}
          disabled={busy}
          className="mt-1 h-12 w-full text-sm text-coral"
        >
          {past ? "Take this off my stubs" : "Not going any more"}
        </button>
      )}
    </Sheet>
  );
}

export function GigButton({ label, className, startOpen = false, ...rest }: { label: string; className: string; startOpen?: boolean } & Omit<React.ComponentProps<typeof GigSheet>, "onClose">) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <button onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
      {open && <GigSheet {...rest} onClose={() => setOpen(false)} />}
    </>
  );
}
