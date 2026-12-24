import Link from "next/link";
import { cleanTags, label } from "@/lib/themes";

/** What someone tapped for a record. Each one opens everything else the crew has tagged with it. */
export function Tags({ tags, className = "" }: { tags?: string[] | null; className?: string }) {
  const list = cleanTags(tags ?? []);
  if (!list.length) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {list.map((id) => (
        <Link key={id} href={`/theme/${id}`} className="flex h-8 items-center rounded-full border border-line px-3 text-[13px]">
          {label(id)}
        </Link>
      ))}
    </div>
  );
}
