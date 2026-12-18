import { NextResponse, type NextRequest } from "next/server";
import { searchRare } from "@/lib/musicbrainz";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ albums: [] });
  const albums = await searchRare(q.slice(0, 100)).catch(() => []);
  return NextResponse.json({ albums }, { headers: { "Cache-Control": "public, s-maxage=3600" } });
}
