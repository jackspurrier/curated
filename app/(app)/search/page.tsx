import Link from "next/link";
import { Suspense } from "react";
import { getMe } from "@/lib/supabase/server";
import { spinning } from "@/lib/spin";
import { Avatar } from "@/components/Avatar";
import { RecordRows } from "@/components/RecordRows";
import { SearchClient } from "./SearchClient";

export const dynamic = "force-dynamic";

async function Spinning() {
  const { supabase, user } = await getMe();
  const { residents, rows } = await spinning(supabase, user!.id);
  return (
    <div className="-mx-5">
      <RecordRows rows={rows} />
      {residents.length > 0 && (
        <section className="mt-8">
          <h2 className="px-5 text-sm text-mute">residents this week</h2>
          <div className="no-scrollbar mt-2.5 flex gap-4 overflow-x-auto px-5 pb-1">
            {residents.map(({ p, n }) => (
              <Link key={p.username} href={`/u/${p.username}`} className="w-[62px] shrink-0 text-center" aria-label={`${p.display_name}, ${n} this week`}>
                <Avatar name={p.display_name} hue={p.hue} size={54} />
                <span className="mt-1.5 block truncate text-[13px] leading-tight">{p.display_name.split(" ")[0]}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ log?: string }> }) {
  const { log } = await searchParams;
  return (
    <Suspense>
      <SearchClient
        browse={
          log === "1" ? null : (
            <Suspense fallback={<div className="mt-8 h-52 animate-pulse rounded-2xl bg-panel" />}>
              <Spinning />
            </Suspense>
          )
        }
      />
    </Suspense>
  );
}
