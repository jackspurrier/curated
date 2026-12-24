"use client";

import { useEffect, useState } from "react";
import { Sheet } from "./Sheet";

/** A picture of someone's shelf to drop in a group chat. */
export function ShareCard({ username, isMe }: { username: string; isMe: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex h-10 items-center rounded-full bg-panel px-4 text-sm font-medium">
        {isMe ? "make a shelf card" : "shelf card"}
      </button>
      {open && (
        <Sheet label="Shelf card" onClose={() => setOpen(false)}>
          <Preview username={username} />
        </Sheet>
      )}
    </>
  );
}

function Preview({ username }: { username: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url = "";
    let live = true;
    // Ready before the tap: phones only open the share sheet straight from a tap.
    fetch(`/api/card?u=${encodeURIComponent(username)}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.blob();
      })
      .then((b) => {
        if (!live) return;
        url = URL.createObjectURL(b);
        setSrc(url);
        setFile(new File([b], `${username}-shelf.png`, { type: "image/png" }));
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [username]);
  async function share() {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    const a = document.createElement("a");
    a.href = src;
    a.download = file.name;
    a.click();
  }
  return (
    <div>
      <div className="mx-auto aspect-[4/5] w-[78%] max-w-[320px] overflow-hidden rounded-md bg-ink">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="Shelf card" className="h-full w-full" />
        ) : (
          <p className="flex h-full items-center justify-center px-6 text-center text-sm text-mute">{failed ? "The card didn't come out. Close this and try again." : "Making it…"}</p>
        )}
      </div>
      <button onClick={share} disabled={!file} className="mt-5 h-14 w-full rounded-full bg-paper font-medium text-ink disabled:opacity-40">
        Share it
      </button>
    </div>
  );
}
