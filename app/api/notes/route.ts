import { NextResponse, type NextRequest } from "next/server";
import { fetchNotes } from "@/lib/wikipedia";

/** Liner notes for a title and artist. Public facts only, kept for a week by Vercel's cache. */
export async function GET(request: NextRequest) {
  const title = request.nextUrl.searchParams.get("title")?.trim().slice(0, 150) ?? "";
  const artist = request.nextUrl.searchParams.get("artist")?.trim().slice(0, 150) ?? "";
  if (!title || !artist) return NextResponse.json({ found: false });
  try {
    return NextResponse.json(await fetchNotes(title, artist), { headers: { "Cache-Control": "public, s-maxage=604800" } });
  } catch (e) {
    return NextResponse.json({ found: false, error: e instanceof Error ? e.message : "failed" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
