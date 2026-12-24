const TONES = [
  { name: "gold", bg: "linear-gradient(135deg,#f0d27a,#c4962c)", ink: "#4a3608" },
  { name: "silver", bg: "linear-gradient(135deg,#e6e8ea,#a9aeb4)", ink: "#33373b" },
  { name: "bronze", bg: "linear-gradient(135deg,#dba677,#a4683a)", ink: "#3d2108" },
];

/** Favourite tracks as a small podium: gold, silver, bronze. */
export function Medals({ tracks, className = "" }: { tracks?: string[]; className?: string }) {
  if (!tracks?.length) return null;
  return (
    <ol className={`space-y-1 text-[13px] leading-snug text-paper/80 ${className}`} aria-label="Favourite tracks">
      {tracks.slice(0, 3).map((t, i) => (
        <li key={t} className="flex items-center gap-2">
          <span
            className="flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full text-[9px] font-medium leading-none"
            style={{ background: TONES[i].bg, color: TONES[i].ink }}
            aria-label={TONES[i].name}
          >
            {i + 1}
          </span>
          <span className="truncate">{t}</span>
        </li>
      ))}
    </ol>
  );
}
