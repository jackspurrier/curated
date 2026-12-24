import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { getMe } from "@/lib/supabase/server";
import { goesFor, label } from "@/lib/themes";
import { points } from "@/lib/score";
import type { Album } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

type L = { album_id: string; rating: number | null; score: number | null; review: string; tags: string[]; albums: Album };

/** The sleeve as data, or null: one missing cover shouldn't spoil the card. */
async function sleeve(url: string | null) {
  if (!url) return null;
  try {
    const res = await fetch(url.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/, "/500x500bb.jpg"), { signal: AbortSignal.timeout(6000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/image\/(jpe?g|png)/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/** A curator's shelf as a picture. Signed-in members only. */
export async function GET(request: NextRequest) {
  const { supabase, profile } = await getMe();
  if (!profile) return new Response("Sign in first", { status: 401 });
  const u = request.nextUrl.searchParams.get("u") ?? profile.username;
  const { data: person } = await supabase.from("profiles").select("id, display_name, username, top4").eq("username", u).maybeSingle();
  if (!person) return new Response("Not found", { status: 404 });
  const { data } = await supabase.from("logs").select("album_id, rating, score, review, tags, albums(*)").eq("user_id", person.id).order("listened_on", { ascending: false }).limit(500);
  const logs = (data ?? []) as unknown as L[];
  const byId = new Map<string, L>();
  for (const l of logs) if (!byId.has(l.album_id)) byId.set(l.album_id, l);
  const chosen = ((person.top4 ?? []) as string[]).map((id) => byId.get(id)).filter((x) => x !== undefined);
  const best = [...byId.values()].sort((a, b) => (points(b) ?? 0) - (points(a) ?? 0));
  const five = [...new Set([...chosen, ...best])].slice(0, 5);
  if (!five.length) return new Response("Nothing on this shelf yet", { status: 404 });
  const art = await Promise.all(five.map((l) => sleeve(l.albums.artwork_url)));
  const themes = goesFor(logs, 3).map((t) => label(t.id));
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
  const Sleeve = ({ i, s }: { i: number; s: number }) =>
    art[i] ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={art[i]!} width={s} height={s} alt="" style={{ objectFit: "cover" }} />
    ) : (
      <div style={{ width: s, height: s, display: "flex", alignItems: "center", justifyContent: "center", background: "#151515", color: "#f6f4f0", fontSize: s / 9, padding: s / 10, textAlign: "center" }}>{cut(five[i].albums.title, 40)}</div>
    );
  const small = 225;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f6f4f0", color: "#151515", padding: 72 }}>
        <div style={{ display: "flex", fontSize: 64, letterSpacing: -2 }}>{`${cut(person.display_name, 20)}'s shelf`}</div>
        <div style={{ display: "flex", marginTop: 40, gap: 36 }}>
          <Sleeve i={0} s={560} />
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 40, lineHeight: 1.1 }}>{cut(five[0].albums.title, 44)}</div>
            <div style={{ display: "flex", fontSize: 30, marginTop: 12, color: "#6f6a61" }}>{cut(five[0].albums.artist, 34)}</div>
            {points(five[0]) != null && <div style={{ display: "flex", fontSize: 72, marginTop: 24 }}>{points(five[0])!.toFixed(2)}</div>}
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 12, gap: 12 }}>
          {five.slice(1).map((l, n) => (
            <div key={l.album_id} style={{ display: "flex", flexDirection: "column", width: small }}>
              <Sleeve i={n + 1} s={small} />
              <div style={{ display: "flex", fontSize: 24, marginTop: 10 }}>{cut(l.albums.title, 17)}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {themes.length > 0 && <div style={{ display: "flex", fontSize: 26, color: "#6f6a61" }}>goes for</div>}
            {themes.length > 0 && <div style={{ display: "flex", fontSize: 34, marginTop: 6 }}>{themes.join(", ")}</div>}
          </div>
          <div style={{ display: "flex", fontSize: 40, letterSpacing: -1 }}>curated</div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, headers: { "Cache-Control": "private, no-store" } }
  );
}
