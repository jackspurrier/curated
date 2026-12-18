import type { Artist } from "@/lib/types";

export function ArtistImage({ artist, size }: { artist: Artist; size: number }) {
  return (
    <span className="relative mx-auto block overflow-hidden rounded-full bg-panel ring-1 ring-white/10" style={{ width: size, height: size }}>
      {artist.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={artist.image} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="flex h-full w-full items-center justify-center font-display text-3xl text-mute">{artist.name.charAt(0)}</span>
      )}
    </span>
  );
}
