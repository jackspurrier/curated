import Link from "next/link";
import type { Album } from "@/lib/types";
import { Avatar } from "./Avatar";

/** Who has it on vinyl, and where to look for your own copy. */
export function OnVinyl({ album, owners }: { album: Album; owners: { username: string; display_name: string; hue: number; me: boolean }[] }) {
  const q = encodeURIComponent(`${album.artist} ${album.title}`);
  const mine = owners.some((o) => o.me);
  const others = owners.filter((o) => !o.me);
  const shops = [
    ["Discogs", `https://www.discogs.com/search/?q=${q}&type=release&format_exact=Vinyl`],
    ["Bandcamp", `https://bandcamp.com/search?q=${q}`],
    ["eBay", `https://www.ebay.co.uk/sch/i.html?_nkw=${q}%20vinyl`],
  ];
  return (
    <section className="mx-5 mt-3 rounded-3xl bg-panel p-5">
      <h2 className="font-display text-[22px]">on vinyl</h2>
      {mine && <p className="mt-1 text-[15px]">It&apos;s on your shelf.</p>}
      {others.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {others.map((o) => (
            <Link key={o.username} href={`/u/${o.username}`} className="flex h-9 items-center gap-1.5 rounded-full border border-line pl-1 pr-3 text-sm">
              <Avatar name={o.display_name} hue={o.hue} size={26} />
              {o.display_name.split(" ")[0]} has a copy
            </Link>
          ))}
        </div>
      )}
      <p className="mt-3 text-sm text-mute">{mine ? "find another" : "find a copy"}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {shops.map(([name, href]) => (
          <a key={name} href={href} target="_blank" rel="noreferrer" className="flex h-11 items-center rounded-full border border-line px-4 text-sm">
            {name} ↗
          </a>
        ))}
      </div>
    </section>
  );
}
