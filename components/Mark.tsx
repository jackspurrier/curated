export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="20" cy="16" r="9.5" fill="#ffb43d" />
      <circle cx="20" cy="16" r="5.5" fill="none" stroke="#0e0d12" strokeOpacity=".35" strokeWidth=".8" />
      <circle cx="20" cy="16" r="2" fill="#0e0d12" />
      <rect x="3" y="6" width="19" height="20" rx="2.2" fill="#ff5c4d" />
    </svg>
  );
}
