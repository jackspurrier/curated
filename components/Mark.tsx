/**
 * The curated wordmark: the record slipping out of its sleeve, then "rated", underlined.
 */
export function Logo({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-baseline font-medium leading-none text-paper ${className}`}
      style={{ fontSize: size, letterSpacing: "-0.035em" }}
      aria-label="curated"
      role="img"
    >
      <Sleeve className="self-center" style={{ height: "0.92em", width: "1.3em", marginRight: "0.1em", transform: "translateY(0.12em)" }} />
      <span aria-hidden className="underline decoration-[0.07em] underline-offset-[0.16em]">
        rated
      </span>
    </span>
  );
}

/** A record with its right edge tucked away, reading as a "c". */
export function Disc({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden>
      <defs>
        <clipPath id="disc-out">
          <rect x="0" y="0" width="17.5" height="24" />
        </clipPath>
      </defs>
      <g clipPath="url(#disc-out)">
        <circle cx="12" cy="12" r="11.5" fill="currentColor" />
        <circle cx="12" cy="12" r="8" fill="none" stroke="var(--disc-hole, #f6f4f0)" strokeOpacity=".22" strokeWidth=".5" />
        <circle cx="12" cy="12" r="3.4" fill="var(--disc-hole, #f6f4f0)" />
      </g>
    </svg>
  );
}

/** The record slipping out of its sleeve to the left: the "c" of the wordmark and the app icon. */
export function Sleeve({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 34 24" className={className} style={style} aria-hidden>
      <circle cx="11" cy="12" r="10.5" fill="currentColor" />
      <circle cx="11" cy="12" r="3.2" fill="var(--disc-hole, #f6f4f0)" />
      <rect x="12.6" y="2.15" width="19.7" height="19.7" fill="var(--disc-hole, #f6f4f0)" stroke="currentColor" strokeWidth="2.3" />
    </svg>
  );
}

/** Just the record and sleeve, for the app header. */
export function SleeveMark({ height = 26 }: { height?: number }) {
  return (
    <span role="img" aria-label="curated" className="inline-flex text-paper">
      <Sleeve style={{ height, width: (height * 34) / 24 }} />
    </span>
  );
}

/** The mark on its own, for tight spots. */
export function Mark({ size = 22 }: { size?: number }) {
  return <Disc style={{ width: size, height: size }} />;
}
