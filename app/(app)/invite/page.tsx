import { getMe } from "@/lib/supabase/server";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";
import { InviteForm } from "./InviteForm";
import { Links, type LinkRow } from "./Links";
import { ProposeForm } from "./ProposeForm";
import { VoteButton } from "./VoteButton";

export const dynamic = "force-dynamic";

type Proposal = {
  id: string;
  name: string;
  note: string;
  status: "pending" | "approved" | "declined";
  created_at: string;
  proposed_by: string;
  profiles: { display_name: string; hue: number; username: string };
  invite_votes: { user_id: string }[];
};

export default async function InvitePage() {
  const { supabase, profile } = await getMe();
  const me = profile!;
  await supabase.rpc("ensure_invites");
  const [{ data: proposalData }, { count: members }, { data: linkData }] = await Promise.all([
    supabase
      .from("invite_proposals")
      .select("id, name, note, status, created_at, proposed_by, profiles!invite_proposals_proposed_by_fkey(display_name, hue, username, og, resident, vip), invite_votes(user_id)")
      .neq("status", "declined")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("invite_links").select("code, claimed_at, used, profiles!invite_links_joined_fkey(display_name)").order("used").order("created_at").limit(30),
  ]);
  const proposals = (proposalData ?? []) as unknown as Proposal[];
  const links: LinkRow[] = ((linkData ?? []) as unknown as { code: string; claimed_at: string | null; used: boolean; profiles: { display_name: string } | null }[]).map((l) => ({ ...l, joined: l.profiles?.display_name ?? null }));
  const spare = links.some((l) => !l.used);
  const pending = proposals.filter((p) => p.status === "pending").sort((a, b) => b.invite_votes.length - a.invite_votes.length);
  const approved = proposals.filter((p) => p.status === "approved");

  return (
    <main className="safe-top px-5 pb-10 pt-4">
      <h1 className="font-display text-[34px] leading-tight">invite your mates</h1>
      <p className="mt-1 text-mute">Send a link. They put their email in and they&apos;re straight in, with you as their first selector.</p>
      <Links rows={links} />
      <h2 className="mt-8 font-display text-[22px]">{me.is_admin ? "or add an email" : "want to bring more?"}</h2>
      {me.is_admin ? (
        <>
          <p className="mt-1 text-mute">You&apos;re the admin, so people you add here can sign in straight away. Curators&apos; proposals wait for you on your profile.</p>
          <InviteForm />
        </>
      ) : (
        <>
          <p className="mt-1 text-mute">
            {spare ? "Once your three links are gone, put" : "Your links are used up. Put"} someone forward and say why; other curators can back them, and Jack lets them in. Emails stay private.
          </p>
          <ProposeForm />
        </>
      )}

      <h2 className="mt-9 text-sm text-mute">
        proposed · <span className="tabular-nums">{pending.length}</span> waiting
      </h2>
      {pending.length === 0 ? (
        <p className="mt-2 text-sm text-mute">No one&apos;s waiting. Propose someone above.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line/60">
          {pending.map((p) => {
            const voted = p.invite_votes.some((v) => v.user_id === me.id);
            return (
              <li key={p.id} className="flex items-start gap-3 py-3">
                <Avatar name={p.name} hue={(p.name.charCodeAt(0) * 37) % 360} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px]">{p.name}</p>
                  <p className="text-sm text-mute">
                    proposed by {p.proposed_by === me.id ? "you" : p.profiles.display_name} · {timeAgo(p.created_at)}
                  </p>
                  {p.note && (
                    <p className="mt-1 text-[15px] text-paper/85">
                      <span className="text-mute">reason · </span>
                      {p.note}
                    </p>
                  )}
                </div>
                <VoteButton id={p.id} count={p.invite_votes.length} voted={voted} />
              </li>
            );
          })}
        </ul>
      )}

      {approved.length > 0 && (
        <>
          <h2 className="mt-8 text-sm text-mute">let in</h2>
          <p className="mt-2 text-[15px] text-paper/80">{approved.map((p) => p.name).join(", ")}</p>
        </>
      )}

      <p className="mt-8 text-sm text-mute">
        <span className="tabular-nums">{members ?? 0}</span> curators so far.
      </p>
    </main>
  );
}
