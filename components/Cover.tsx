"use client";

import { useState } from "react";
import type { Album } from "@/lib/types";

/** Album art with a soft placeholder while loading or if art is missing. */
export function Cover({
  album,
  className = "",
  rounded = "rounded-md",
  thumb = false,
}: {
  album: Pick<Album, "title" | "artwork_url">;
  className?: string;
  rounded?: string;
  /** Small spots (lists, feed) load a lighter image. */
  thumb?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src =
    thumb && album.artwork_url ? album.artwork_url.replace(/\/\d+x\d+bb\./, "/300x300bb.").replace(/\/front-500$/, "/front-250") : album.artwork_url;
  return (
    <div className={`relative aspect-square overflow-hidden bg-panel ${rounded} ${className}`}>
      {album.artwork_url && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src!}
          alt={album.title}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-2 text-center font-display text-sm text-mute">
          {album.title}
        </div>
      )}
      <div className={`pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5 ${rounded}`} />
    </div>
  );
}
