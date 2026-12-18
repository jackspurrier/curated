/** Reactions, in music terms. Kept in step with the database check. */
export const EMOJIS = ["🔥", "🔁", "🎧", "🕺", "🥲", "🤯", "😂", "❤️"] as const;

export const EMOJI_LABELS: Record<(typeof EMOJIS)[number], string> = {
  "🔥": "banger",
  "🔁": "on repeat",
  "🎧": "headphones",
  "🕺": "dancefloor",
  "🥲": "feels",
  "🤯": "mind-blown",
  "😂": "ha",
  "❤️": "love",
};

export const labelFor = (e: string) => EMOJI_LABELS[e as (typeof EMOJIS)[number]] ?? "";
