/** Home-screen icon: the record sliding out of its sleeve to the left. */
export function AppIcon({ s }: { s: number }) {
  const size = s * 0.46;
  const top = (s - size) / 2;
  const line = Math.max(3, Math.round(s * 0.022));
  return (
    <div style={{ width: s, height: s, background: "#f6f4f0", display: "flex", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          width: size,
          height: size,
          left: s * 0.14,
          top,
          borderRadius: "50%",
          background: "#151515",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ width: size * 0.3, height: size * 0.3, borderRadius: "50%", background: "#f6f4f0" }} />
      </div>
      <div
        style={{
          position: "absolute",
          left: s * 0.4,
          top,
          width: size,
          height: size,
          background: "#f6f4f0",
          border: `${line}px solid #151515`,
        }}
      />
    </div>
  );
}
