import { redirect } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import { TabBar } from "@/components/TabBar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile } = await getMe();
  if (!user) redirect("/login");
  if (!profile) {
    // Signed in but not on the invite list (RLS hides their profile).
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="font-display text-3xl">You&apos;re not on the list yet</p>
        <p className="text-mute">curated is invite-only. Ask a curator who&apos;s in to invite {user.email}.</p>
        <form action="/auth/signout" method="post">
          <button className="text-gold">Sign out</button>
        </form>
      </main>
    );
  }
  if (!profile.onboarded) redirect("/welcome");
  const { data: unread } = await supabase.rpc("unread_activity");
  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-28">
      {children}
      <TabBar username={profile.username} unread={typeof unread === "number" ? unread : 0} />
    </div>
  );
}
