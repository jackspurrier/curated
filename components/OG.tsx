/** Worn by the first 50 curators, for good. */
export function OG({ on, className = "" }: { on?: boolean | null; className?: string }) {
  if (!on) return null;
  return (
    <span
      title="OG: one of the first 50 curators"
      aria-label="OG, one of the first 50 curators"
      className={`ml-1 inline-block rounded-[3px] border border-current px-[3px] align-[1.5px] text-[9px] font-medium leading-[12px] tracking-normal text-paper ${className}`}
    >
      OG
    </span>
  );
}
