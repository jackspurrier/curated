import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Mark";
import { SignIn } from "@/components/SignIn";

export const dynamic = "force-dynamic";

async function inviter(code: string): Promise<string | null> {
  if (!/^[a-z0-9]{8,20}$/i.test(code)) return null;
  const { data } = await (await createClient()).rpc("invite_from", { p_code: code });
  return typeof data === "string" ? data.split(" ")[0] : null;
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const from = await inviter((await params).code);
  const title = from ? `${from} wants you on curated` : "curated";
  const description = "Rate albums with your mates, argue about them, and put each other on to new ones.";
  return { title, description, openGraph: { title, description, siteName: "curated" }, robots: { index: false } };
}

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const from = await inviter(code);
  if (!from)
    return (
      <main className="safe-top mx-auto flex min-h-dvh max-w-md flex-col px-7">
        <div className="pt-8">
          <Logo size={30} />
        </div>
        <div className="flex flex-1 flex-col justify-end pb-14">
          <h1 className="font-display text-[36px] leading-[1.06]">This link&apos;s been used.</h1>
          <p className="mt-3 text-[17px] text-mute">Each one lets in one person. Ask your friend for another, or sign in if you&apos;ve already joined.</p>
          <Link href="/login" className="mt-8 flex h-14 items-center justify-center rounded-full bg-paper font-medium text-ink">
            Sign in
          </Link>
        </div>
      </main>
    );
  return <SignIn code={code} from={from} />;
}
