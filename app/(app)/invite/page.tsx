import { getMe } from "@/lib/supabase/server";
import { InviteForm } from "./InviteForm";

export const dynamic = "force-dynamic";

export default async function InvitePage() {
  const { supabase } = await getMe();
  const [{ data: invites }, { data: members }] = await Promise.all([
    supabase.from("allowed_emails").select("email, created_at").order("created_at", { ascending: false }),
    supabase.from("profiles").select("id"),
  ]);

  return (
    <main className="safe-top px-5 pt-4">
      <h1 className="font-display text-[34px] leading-tight">invite curators</h1>
      <p className="mt-1 text-mute">
        curated is just for your crew. Add a friend&apos;s email, then send them the link. They sign in with that email, with no password.
      </p>
      <InviteForm />
      <h2 className="mt-8 text-sm font-semibold text-mute">
        on the list · {invites?.length ?? 0} invited, {members?.length ?? 0} joined
      </h2>
      <ul className="mt-2 divide-y divide-line/60">
        {(invites ?? []).map((i) => (
          <li key={i.email} className="truncate py-3 text-paper/85">
            {i.email}
          </li>
        ))}
      </ul>
    </main>
  );
}
