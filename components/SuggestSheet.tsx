"use client";

import { useEffect, useState, useTransition } from "react";
import type { Album } from "@/lib/types";
import { suggestAlbum } from "@/app/actions";
import { Cover } from "./Cover";
import { Avatar } from "./Avatar";
import { useFriends } from "./Mentions";

/** Pick friends and say why they'd like it. It lands in their inbox and their saved page. */
export function SuggestSheet({ album, meId, onClose, preselect }: { album: Album; meId: string; onClose: () => void; preselect?: string[] }) {
  const friends = useFriends().filter((f) => f.id !== meId);
  const [to, setTo] = useState<string[]>(preselect ?? []);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<number | null>(null);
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

  function send() {
    setError("");
    start(async () => {
      const res = await suggestAlbum(album.id, to, note);
      if (res.error) return setError(res.error);
      setDone(res.sent ?? 0);
      setTimeout(onClose, 1400);
    });
  }

  const names = friends.filter((f) => to.includes(f.id)).map((f) => f.display_name.split(" ")[0]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`Suggest ${album.title}`}>
      <button aria-label="Close" className="absolute inset-0 animate-fade bg-paper/25 backdrop-blur-sm" onClick={onClose} />
      <div className="safe-bottom relative max-h-[92dvh] w-full max-w-xl animate-rise overflow-y-auto rounded-t-[20px] bg-panel px-5 pt-3">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />

        {done !== null ? (
          <div className="py-10 text-center">
            <p className="font-display text-[26px]">sent.</p>
            <p className="mt-1 text-mute">{done ? `${names.join(", ")} will see it in their inbox.` : "They'd already had this one from you."}</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <Cover album={album} className="w-14 shrink-0" thumb />
              <div className="min-w-0">
                <p className="text-sm text-mute">suggest</p>
                <p className="truncate font-display text-[20px] leading-tight">{album.title}</p>
                <p className="truncate text-sm text-mute">{album.artist}</p>
              </div>
            </div>

            <p className="mt-6 text-sm text-mute">to</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {friends.map((f) => {
                const on = to.includes(f.id);
                return (
                  <button
                    key={f.id}
                    onClick={() => setTo(on ? to.filter((x) => x !== f.id) : [...to, f.id])}
                    aria-pressed={on}
                    className={`flex h-11 items-center gap-2 rounded-full border pl-1.5 pr-4 text-[15px] transition ${on ? "border-paper bg-paper text-ink" : "border-line"}`}
                  >
                    <Avatar name={f.display_name} hue={f.hue} size={30} />
                    {f.display_name}
                  </button>
                );
              })}
              {friends.length === 0 && <p className="text-mute">Invite some curators first.</p>}
            </div>

            <label htmlFor="why" className="mt-6 block text-sm text-mute">
              why they&apos;d like it <span className="text-mute/70">(optional)</span>
            </label>
            <textarea
              id="why"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              placeholder={names.length === 1 ? `${names[0]}, this is basically everything you loved about…` : "You'll love the second half…"}
              className="mt-2 w-full resize-none rounded-xl border border-line bg-ink p-4 focus:border-paper focus:outline-none"
            />
            {error && <p className="mt-2 text-sm text-coral">{error}</p>}
            <button
              onClick={send}
              disabled={pending || to.length === 0}
              className="mt-4 h-14 w-full rounded-full bg-paper font-medium text-ink transition active:scale-[.98] disabled:opacity-40"
            >
              {pending ? "Sending…" : to.length ? `Suggest to ${names.join(", ")}` : "Pick who to suggest it to"}
            </button>
            <div className="h-3" />
          </>
        )}
      </div>
    </div>
  );
}
