import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import { CLASH_SELECT, type Clash } from "@/lib/rounds";
import { PageHead } from "@/components/PageHead";
import { nice } from "@/lib/week";
import { ClashBoard, type Vote } from "./ClashBoard";

export const dynamic = "force-dynamic";

export default async function ClashPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, profile } = await getMe();
  const [{ data: c }, { data: v }, { data: g }] = await Promise.all([
    supabase.from("clashes").select(CLASH_SELECT).eq("id", id).maybeSingle(),
    supabase.from("clash_votes").select("user_id, pick, rounds, take, created_at, profiles!clash_votes_user_id_fkey(username, display_name, hue, og, resident, vip)").eq("clash_id", id).order("created_at"),
    supabase.from("clash_agrees").select("voter, user_id, agree").eq("clash_id", id),
  ]);
  if (!c) notFound();
  const clash = c as unknown as Clash;
  const agrees = (g ?? []) as { voter: string; user_id: string; agree: boolean }[];
  const votes = ((v ?? []) as unknown as Omit<Vote, "yes" | "no" | "mine">[]).map((x) => {
    const on = agrees.filter((a) => a.voter === x.user_id);
    return { ...x, yes: on.filter((a) => a.agree).length, no: on.filter((a) => !a.agree).length, mine: on.find((a) => a.user_id === profile!.id)?.agree ?? null };
  });
  const over = new Date(clash.ends_at) <= new Date();
  return (
    <main className="pb-6">
      <PageHead title={clash.kind === "crew" ? "the crew's clash" : `${clash.by?.display_name.split(" ")[0]}'s clash`}>
        {over ? `Settled ${nice(clash.ends_at)}` : `Closes ${nice(clash.ends_at)}`} ·{" "}
        <Link href="/clash" className="underline underline-offset-2">
          all clashes
        </Link>
      </PageHead>
      <ClashBoard clash={clash} votes={votes} meId={profile!.id} over={over} />
    </main>
  );
}
