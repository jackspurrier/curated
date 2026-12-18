import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Supabase pauses free projects after a week with no requests; a daily ping keeps curated awake.
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { error } = await supabase.rpc("ping");
  return NextResponse.json({ ok: !error, at: new Date().toISOString() }, { status: error ? 500 : 200 });
}
