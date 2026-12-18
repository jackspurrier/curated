import { NextResponse, type NextRequest } from "next/server";
import { search } from "@/lib/itunes";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ artists: [], albums: [] });
  try {
    const result = await search(q.slice(0, 100));
    return NextResponse.json(result, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  } catch {
    return NextResponse.json({ artists: [], albums: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
