export type Season = "spring" | "summer" | "autumn" | "winter";

/** Meteorological season for a date; flipped south of the equator. */
export function seasonFor(dateISO: string, lat?: number | null): Season {
  const m = Number(dateISO.slice(5, 7));
  const north: Season = m >= 3 && m <= 5 ? "spring" : m >= 6 && m <= 8 ? "summer" : m >= 9 && m <= 11 ? "autumn" : "winter";
  if (lat == null || lat >= 0) return north;
  return ({ spring: "autumn", summer: "winter", autumn: "spring", winter: "summer" } as const)[north];
}
