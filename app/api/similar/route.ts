import { NextResponse, type NextRequest } from "next/server";
import { similarArtists } from "@/lib/similar";

export const maxDuration = 60;

/** Who else fans of an artist play. Public catalogue facts only; cached for a week. */
export async function GET(request: NextRequest) {
  const artist = request.nextUrl.searchParams.get("artist")?.trim().slice(0, 120) ?? "";
  if (artist.length < 2) return NextResponse.json({ artists: [] });
  try {
    return NextResponse.json({ artists: await similarArtists(artist) }, { headers: { "Cache-Control": "public, s-maxage=604800" } });
  } catch (e) {
    return NextResponse.json({ artists: [], error: e instanceof Error ? e.message : "failed" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
