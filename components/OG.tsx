/** What someone wears beside their name: OG for the first 50 curators, a gold record for super users, a black one for residents. */
export function OG({ on, resident, vip, className = "" }: { on?: boolean | null; resident?: boolean | null; vip?: boolean | null; className?: string }) {
  if (!on && !resident && !vip) return null;
  return (
    <>
      {on && (
        <span
          title="OG: one of the first 50 curators"
          aria-label="OG, one of the first 50 curators"
          className={`ml-1 inline-block rounded-[3px] border border-current px-[3px] align-[1.5px] text-[9px] font-medium leading-[12px] tracking-normal text-paper ${className}`}
        >
          OG
        </span>
      )}
      {(vip || resident) && (
        <svg width="13" height="13" viewBox="0 0 24 24" role="img" aria-label={vip ? "super user" : "resident"} className="ml-1 inline-block shrink-0 align-[-1.5px] text-paper">
          <circle cx="12" cy="12" r="11" fill={vip ? "#d4a017" : "currentColor"} />
          <circle cx="12" cy="12" r="7.6" fill="none" stroke="#f6f4f0" strokeOpacity={vip ? ".8" : ".45"} strokeWidth="1" />
          <circle cx="12" cy="12" r="3.4" fill="#f6f4f0" />
        </svg>
      )}
    </>
  );
}
