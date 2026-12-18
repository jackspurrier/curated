import { NextResponse, type NextRequest } from "next/server";
import { getMe } from "@/lib/supabase/server";

/**
 * Roughly where you are, from Vercel's connection info (city-level, no GPS, no prompt).
 * Used to pre-fill the place on a rating; returns nothing if you've switched that off.
 */
export async function GET(request: NextRequest) {
  const { supabase, user } = await getMe();
  if (!user) return NextResponse.json({});
  const { data: settings } = await supabase.from("private_settings").select("stamp_place").eq("user_id", user.id).maybeSingle();
  if (settings && settings.stamp_place === false) return NextResponse.json({ off: true });
  const h = request.headers;
  const decode = (v: string | null) => {
    try {
      return v ? decodeURIComponent(v) : null;
    } catch {
      return v;
    }
  };
  const lat = Number(h.get("x-vercel-ip-latitude"));
  return NextResponse.json(
    { city: decode(h.get("x-vercel-ip-city")), country: h.get("x-vercel-ip-country"), lat: Number.isFinite(lat) ? lat : null },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
