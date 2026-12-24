import { NextResponse, type NextRequest } from "next/server";
import { baseTitle, clean, normalize, search } from "@/lib/itunes";
import type { Album } from "@/lib/types";
import { CLASSICS, PAGE, PAGES } from "@/lib/wall";

export const maxDuration = 30;

type ChartItem = { id: string; name: string; artistName: string; releaseDate?: string; artworkUrl100?: string; genres?: { name: string }[] };

/** Sleeves to choose from: the classics, then the UK album chart last. Public and cached, so it's quick. */
export async function GET(request: NextRequest) {
  const p = Math.max(0, Math.min(PAGES - 1, Number(request.nextUrl.searchParams.get("p")) || 0));
  try {
    let albums: Album[];
    let keep = 30 * 86400;
    if (p === PAGES - 1) {
      keep = 86400;
      const res = await fetch("https://rss.applemarketingtools.com/api/v2/gb/music/most-played/50/albums.json", { signal: AbortSignal.timeout(8000), cache: "no-store" });
      if (!res.ok) throw new Error(`chart ${res.status}`);
      const items = ((await res.json()).feed?.results ?? []) as ChartItem[];
      albums = items
        .filter((x) => !/now that's what|soundtrack|christmas|xmas|holiday|various|\bnoise\b|sleep|rain sounds|nature sounds|relax|meditation|lullab|bab(y|ies)|white noise|study music|\bhits\b|playlist|nursery/i.test(`${x.name} ${x.artistName}`))
        .map((x) =>
          normalize({ collectionId: Number(x.id), collectionName: x.name, artistName: x.artistName, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, primaryGenreName: x.genres?.find((g) => g.name !== "Music")?.name })
        )
        .filter((a) => a !== null)
        .slice(0, 24);
    } else {
      const found = await Promise.all(
        CLASSICS.slice(p * PAGE, (p + 1) * PAGE).map(async (c) => {
          const [title, artist] = c.split("|");
          const r = await search(`${title} ${artist}`).catch(() => null);
          const same = r?.albums.filter((a) => clean(a.artist).includes(clean(artist)) || clean(artist).includes(clean(a.artist))) ?? [];
          return same.find((a) => clean(a.title) === clean(title)) ?? same.find((a) => clean(baseTitle(a.title)) === clean(title) && !/instrumental|remix|live|demo/i.test(a.title)) ?? null;
        })
      );
      albums = found.filter((a) => a !== null);
      // Apple may have turned some away for asking too fast: don't hold on to a thin page.
      if (albums.length < PAGE * 0.6) keep = 120;
    }
    return NextResponse.json({ albums }, { headers: { "Cache-Control": `public, s-maxage=${keep}, stale-while-revalidate=${keep * 2}` } });
  } catch {
    return NextResponse.json({ albums: [] }, { headers: { "Cache-Control": "public, s-maxage=60" } });
  }
}
