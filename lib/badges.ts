/** What each badge is called and what it takes. Targets live in the database (private.badge_target); keep the wording in step. */
export const BADGES: { k: string; name: string; how: string; unit: string }[] = [
  { k: "super", name: "super user", how: "Handed out by Jack to the people who make curated better. You can't chase this one.", unit: "" },
  { k: "resident", name: "resident", how: "Take part on six different days in a month. It's yours while you keep turning up.", unit: "days" },
  { k: "five", name: "first five", how: "Rate five albums.", unit: "albums" },
  { k: "critic", name: "the critic", how: "Write ten reviews, a sentence or more each.", unit: "reviews" },
  { k: "ears", name: "good ears", how: "Love an album first, then have someone else love it after you. Three times.", unit: "times" },
  { k: "talker", name: "the talker", how: "Reply to fifteen of other people's reviews.", unit: "reviews" },
  { k: "digger", name: "the digger", how: "Rate twenty-five albums.", unit: "albums" },
  { k: "trusted", name: "trusted", how: "Be picked as a selector by five people.", unit: "people" },
  { k: "frontrow", name: "front row", how: "Rate five gigs you've been to.", unit: "gigs" },
  { k: "fullmarks", name: "full marks", how: "Get every question right in a weekly quiz.", unit: "quiz" },
  { k: "plusone", name: "plus one", how: "Bring in two friends who go on to rate something.", unit: "friends" },
];
export const badgeName = (k: string) => BADGES.find((b) => b.k === k)?.name;
