import { NextResponse, type NextRequest } from "next/server";
import { searchAlbums } from "@/lib/itunes";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ albums: [] });
  const albums = await searchAlbums(q.slice(0, 100));
  return NextResponse.json({ albums }, { headers: { "Cache-Control": "public, s-maxage=3600" } });
}
