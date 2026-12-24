/** The rounds in a clash. Keys are stored with votes, so don't rename them. */
export const ROUNDS = [
  { k: "tune", label: "the biggest tune" },
  { k: "deep", label: "the deep cuts" },
  { k: "skips", label: "fewest skips" },
  { k: "sleeve", label: "the sleeve" },
  { k: "replay", label: "the replay" },
] as const;
export type Side = "a" | "b";
