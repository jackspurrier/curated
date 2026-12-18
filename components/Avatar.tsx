export function Avatar({ name, hue, size = 32 }: { name: string; hue: number; size?: number }) {
  const letter = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-ink"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.45,
        background: `linear-gradient(135deg, hsl(${hue} 90% 72%), hsl(${(hue + 40) % 360} 85% 58%))`,
      }}
      aria-hidden
    >
      {letter}
    </span>
  );
}
