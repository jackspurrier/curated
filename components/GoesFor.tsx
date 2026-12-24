import Link from "next/link";
import { label } from "@/lib/themes";
import { TagCatchUp, type Untagged } from "./TagCatchUp";

/** What someone goes for, worked out from their taps, reviews and scores. */
export function GoesFor({ name, isMe, themes, shared, untagged }: { name: string; isMe: boolean; themes: { id: string; n: number }[]; shared: string[]; untagged: Untagged[] }) {
  if (!themes.length && !(isMe && untagged.length)) return null;
  return (
    <section className="mt-4 px-5">
      {themes.length > 0 && (
        <>
          <p className="text-sm text-mute">{isMe ? "you go for" : `${name} goes for`}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {themes.map((t) => (
              <Link key={t.id} href={`/theme/${t.id}`} className="flex h-10 items-center gap-1.5 rounded-full bg-panel px-3.5 text-[15px]">
                {label(t.id)} <span className="text-sm tabular-nums text-mute">{t.n}</span>
              </Link>
            ))}
          </div>
          {shared.length > 0 && <p className="mt-2 text-sm text-mute">You both go for {shared.map((s) => label(s)).join(", ")}.</p>}
        </>
      )}
      {isMe && untagged.length > 0 && (
        <div className="mt-3">
          <TagCatchUp rows={untagged} />
        </div>
      )}
    </section>
  );
}
