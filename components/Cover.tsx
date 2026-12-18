import type { Album } from "@/lib/types";

/** Album art with a soft placeholder while loading or if art is missing. */
export function Cover({
  album,
  className = "",
  rounded = "rounded-md",
}: {
  album: Pick<Album, "title" | "artwork_url">;
  className?: string;
  rounded?: string;
}) {
  return (
    <div className={`relative aspect-square overflow-hidden bg-panel ${rounded} ${className}`}>
      {album.artwork_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={album.artwork_url}
          alt={album.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-2 text-center font-display text-sm text-mute">
          {album.title}
        </div>
      )}
      <div className={`pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10 ${rounded}`} />
    </div>
  );
}
