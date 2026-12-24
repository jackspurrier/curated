/** The date in London, as yyyy-mm-dd. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

/** The Monday that starts this week. */
export function monday(iso = today()) {
  const d = new Date(iso + "T12:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export const nice = (iso: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(iso.slice(0, 10) + "T12:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
