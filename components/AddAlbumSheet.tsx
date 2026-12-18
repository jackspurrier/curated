"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { readLink, findMatches, createAlbum, type Match, type NewAlbum } from "@/app/actions";

const KINDS: [NewAlbum["kind"], string][] = [
  ["LP", "album"],
  ["EP", "EP"],
  ["Mixtape", "mixtape"],
  ["Live", "live"],
  ["Unreleased", "unreleased"],
];

/** Shrink a photo to a square-ish JPEG before upload, so covers load fast. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const max = 900;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Couldn't read that photo"))), "image/jpeg", 0.86));
}

/**
 * Add a record that isn't in the catalogue: paste a link to fill it in, or type it.
 * Close matches show as you go, so the same record isn't added twice.
 */
export function AddAlbumSheet({ initial, onClose }: { initial?: { title?: string; link?: string }; onClose: () => void }) {
  const router = useRouter();
  const [link, setLink] = useState(initial?.link ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [artist, setArtist] = useState("");
  const [year, setYear] = useState("");
  const [kind, setKind] = useState<NewAlbum["kind"]>("LP");
  const [art, setArt] = useState<string | null>(null);
  const [source, setSource] = useState("manual");
  const [reading, setReading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const lastRead = useRef("");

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

  // Read a pasted link once it looks complete.
  useEffect(() => {
    const url = link.trim();
    if (!/^https?:\/\/\S+\.\S+/.test(url) || url === lastRead.current) return;
    const t = setTimeout(async () => {
      lastRead.current = url;
      setReading(true);
      setNote("");
      const res = await readLink(url);
      setReading(false);
      if (!res.preview) return setNote(res.error ?? "");
      const p = res.preview;
      setTitle(p.title);
      setArtist(p.artist);
      if (p.year) setYear(String(p.year));
      if (p.artwork_url) setArt(p.artwork_url);
      setSource(p.source);
      if (p.source === "soundcloud" || p.source === "youtube") setKind((k) => (k === "LP" ? "Mixtape" : k));
    }, 350);
    return () => clearTimeout(t);
  }, [link]);

  // Look for the same record as the details settle.
  useEffect(() => {
    if (title.trim().length < 2) return setMatches([]);
    const t = setTimeout(async () => setMatches(await findMatches(title, artist).catch(() => [])), 600);
    return () => clearTimeout(t);
  }, [title, artist]);

  async function pickPhoto(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    setNote("");
    try {
      const blob = await shrink(f);
      const supabase = createClient();
      const path = `up_${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from("covers").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      setArt(supabase.storage.from("covers").getPublicUrl(path).data.publicUrl);
    } catch {
      setNote("Couldn't upload that photo. Try another.");
    } finally {
      setUploading(false);
    }
  }

  function open(id: string) {
    onClose();
    router.push(`/album/${id}`);
  }

  function add() {
    setNote("");
    start(async () => {
      const res = await createAlbum({
        title,
        artist,
        year: year ? Number(year) : null,
        kind,
        artwork_url: art,
        source,
        source_url: link.trim() || null,
      });
      if ("error" in res && res.error) return setNote(res.error);
      if ("id" in res && res.id) {
        onClose();
        router.push(`/album/${res.id}?rate=1`);
      }
    });
  }

  const field = "h-12 w-full border-0 border-b border-line bg-transparent px-0 text-[17px] placeholder:text-mute/70 focus:border-paper focus:outline-none";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Add a record">
      <button aria-label="Close" className="absolute inset-0 animate-fade bg-paper/25 backdrop-blur-sm" onClick={onClose} />
      <div className="safe-bottom relative max-h-[94dvh] w-full max-w-xl animate-rise overflow-y-auto rounded-t-[20px] bg-panel px-5 pt-3">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        <p className="font-display text-[24px]">add a record</p>

        <label htmlFor="link" className="sr-only">
          Link
        </label>
        <div className="relative mt-3">
          <input
            id="link"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Paste a SoundCloud, Bandcamp, YouTube or Discogs link"
            className="h-12 w-full rounded-full border border-line bg-ink px-4 pr-10 text-[15px] placeholder:text-mute/80 focus:border-paper focus:outline-none"
          />
          {reading && <span className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-mute border-t-transparent" />}
        </div>
        <p className="mt-1.5 px-1 text-xs text-mute">or fill it in yourself</p>

        <div className="mt-4 flex gap-4">
          <button
            type="button"
            onClick={() => file.current?.click()}
            className="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-md border border-dashed border-line bg-ink text-center text-xs text-mute"
            aria-label={art ? "Change the cover" : "Add a cover photo"}
          >
            {art ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={art} alt="" className="h-full w-full object-cover" />
            ) : uploading ? (
              "uploading…"
            ) : (
              <span className="px-2">
                cover
                <br />
                photo or sleeve
              </span>
            )}
          </button>
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          <div className="min-w-0 flex-1">
            <label htmlFor="t" className="sr-only">
              Title
            </label>
            <input id="t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className={field} />
            <label htmlFor="a" className="sr-only">
              Artist
            </label>
            <input id="a" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Artist" className={field} />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <label htmlFor="y" className="sr-only">
            Year
          </label>
          <input
            id="y"
            inputMode="numeric"
            value={year}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="Year"
            className="h-9 w-[72px] shrink-0 rounded-full border border-line bg-transparent px-3 text-center text-sm focus:border-paper focus:outline-none"
          />
          {KINDS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              className={`h-9 shrink-0 rounded-full px-3.5 text-sm ${kind === k ? "bg-paper text-ink" : "border border-line text-mute"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {matches.length > 0 && (
          <div className="mt-5">
            <p className="text-sm text-mute">already here? tap to open it instead</p>
            <ul className="mt-1">
              {matches.map((m) => (
                <li key={m.id}>
                  <button onClick={() => open(m.id)} className="flex w-full items-center gap-3 py-2 text-left">
                    <span className="h-11 w-11 shrink-0 overflow-hidden rounded bg-ink">
                      {m.artwork_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.artwork_url} alt="" className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{m.title}</span>
                      <span className="block truncate text-sm text-mute">
                        {m.artist}
                        {m.year ? ` · ${m.year}` : ""}
                        {m.where === "curated" ? " · on curated" : m.where === "rare" ? " · MusicBrainz" : ""}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {note && <p className="mt-3 text-sm text-mute">{note}</p>}

        <button
          onClick={add}
          disabled={pending || uploading || !title.trim() || !artist.trim()}
          className="mt-5 h-14 w-full rounded-full bg-paper font-medium text-ink transition active:scale-[.98] disabled:opacity-40"
        >
          {pending ? "Adding…" : matches.length ? "None of these, add mine" : "Add & rate"}
        </button>
        <div className="h-3" />
      </div>
    </div>
  );
}
