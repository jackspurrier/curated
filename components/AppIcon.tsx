export function AppIcon({ s }: { s: number }) {
  return (
    <div style={{ width: s, height: s, background: "#0e0d12", display: "flex", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          width: s * 0.56,
          height: s * 0.56,
          left: s * 0.34,
          top: s * 0.22,
          borderRadius: "50%",
          background: "#ffb43d",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ width: s * 0.12, height: s * 0.12, borderRadius: "50%", background: "#0e0d12" }} />
      </div>
      <div
        style={{
          position: "absolute",
          width: s * 0.58,
          height: s * 0.62,
          left: s * 0.12,
          top: s * 0.19,
          borderRadius: s * 0.06,
          background: "#ff5c4d",
        }}
      />
    </div>
  );
}

