/** The liner-note facts you can follow from one record to the next. */
export const HOLES: Record<string, string> = {
  "produced by": "Everything they had a hand in.",
  "recorded at": "Made in the same room.",
  label: "Out on the same label.",
  genre: "From the same corner of the shop.",
};
export const holeUrl = (k: string, v: string) => `/hole?${new URLSearchParams({ k, v })}`;
