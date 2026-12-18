import { redirect } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import { WelcomeForm } from "./WelcomeForm";

export default async function Welcome({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  const { user, profile } = await getMe();
  if (!user) redirect("/login");
  if (!profile) redirect("/");
  return (
    <main className="safe-top mx-auto min-h-dvh max-w-xl px-6 pt-10">
      <h1 className="font-display text-[42px] leading-[1.05]">
        {edit ? "Your profile" : <>Welcome to <em className="text-gold">Curated</em></>}
      </h1>
      <p className="mt-2 text-mute">{edit ? "Change how friends see you." : "Pick a name your friends will recognise."}</p>
      <WelcomeForm profile={{ username: profile.username, display_name: profile.display_name, bio: profile.bio }} editing={!!edit} />
    </main>
  );
}
