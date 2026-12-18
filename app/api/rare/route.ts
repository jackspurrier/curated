import { NextResponse, type NextRequest } from "next/server";
import { searchRare } from "@/lib/musicbrainz";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ albums: [] });
  try {
    const albums = await searchRare(q.slice(0, 100));
    return NextResponse.json({ albums }, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  } catch (e) {
    return NextResponse.json({ albums: [], error: e instanceof Error ? e.message : "failed" }, { headers: { "Cache-Control": "no-store" } });
  }
}
