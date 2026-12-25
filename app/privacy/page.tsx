import Link from "next/link";
import { Logo } from "@/components/Mark";

export const metadata = { title: "Privacy · curated" };

const UPDATED = "24 December 2026 (better/worse picks, clashes, gigs and the quiz added)";
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

const SECTIONS: { h: string; body: React.ReactNode }[] = [
  {
    h: "The short version",
    body: (
      <>
        curated is a small, invite-only app for rating albums with people you know. We keep what you put in it, so your curators can see it. We don&apos;t sell it,
        show ads or track you around the web. You can delete your account and everything you&apos;ve posted at any time, from your profile.
      </>
    ),
  },
  {
    h: "What we keep",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Your email address, to sign you in and to check you were invited.</li>
        <li>Your profile: name, username, bio and your high fidelity five.</li>
        <li>What you post: ratings, reviews, replies, reactions, tags, suggestions, your crates (queued, vinyl, live), the records you say you own and who your selectors are.</li>
        <li>
          Your better/worse picks and the recommendations you wave away. Only you can see these; the scores they produce are shown on your ratings.
        </li>
        <li>Reviews you keep off the cypher aren&apos;t private: they stay out of the home feed, but anyone on curated can still see them on your shelf and the album page.</li>
        <li>Badges you&apos;ve earned, which everyone on curated can see. How close you are to the next one is only shown to you.</li>
        <li>Invite links: which of yours have been used, and who joined. The email a friend types in is never shown to you.</li>
        <li>What got you about a record: the words you tap when you rate. Your shelf uses these, and music words in your reviews, to show what you go for.</li>
        <li>Clash votes, record of the week posts, quiz scores, and gigs: whether you&apos;re going or went, who with (including names you type of people not on curated), and what you thought.</li>
        <li>Records you add, including any cover photo you upload.</li>
        <li>
          Where and when you rated something: the date, the season, and your city, worked out roughly from your internet connection (never GPS). The city is shown on
          the rating so you can remove it, and you can switch it off in your profile.
        </li>
        <li>If you choose to add it, your birth year. It&apos;s private to you and only used to filter your own shelf by age.</li>
        <li>Reports you make and people you block. These are private to you and whoever runs curated.</li>
      </ul>
    ),
  },
  {
    h: "Who can see it",
    body: (
      <>
        Everything you post is visible to other signed-in members of curated, and to no one else. Blocking someone hides their posts from you and stops them
        reaching you. Reports are seen only by whoever runs curated. Links you share open only for invited members.
      </>
    ),
  },
  {
    h: "Services we use",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Supabase stores the database and cover images, in London.</li>
        <li>Vercel runs the app, also in London.</li>
        <li>An email service sends your sign-in links.</li>
        <li>
          Album search goes from your phone to Apple&apos;s iTunes catalogue and to MusicBrainz, and album pages look up Spotify links through Odesli. Only search
          terms and album details are sent, never your account details.
        </li>
        <li>
          Recommendations are worked out inside curated with fixed rules, including counting music words in your reviews. No AI reads them. To find similar artists
          our server sends artist names, never yours, to Wikidata and ListenBrainz, and to Ticketmaster for tour dates.
        </li>
        <li>Links you paste (SoundCloud, Bandcamp, YouTube, Discogs) are fetched to fill in album details.</li>
        <li>Liner notes come from Wikipedia. We send the album title and artist from our server, nothing about you, and keep the short result.</li>
      </ul>
    ),
  },
  {
    h: "Cookies",
    body: <>Two kinds only: one to keep you signed in, and one to remember whether the cypher shows all curators or just your selectors. No analytics or advertising cookies.</>,
  },
  {
    h: "How long we keep it",
    body: (
      <>
        Until you delete it. Deleting a review removes it and its replies and reactions. Deleting your account removes your profile and everything you posted, and
        takes your email off the invite list. Records you added stay for others but no longer show they came from you.
      </>
    ),
  },
  {
    h: "Your rights",
    body: (
      <>
        Under UK data protection law you can ask for a copy of your data, ask us to correct or delete it, or object to how it&apos;s used.{" "}
        {CONTACT ? (
          <>
            Email <a className="underline underline-offset-2" href={`mailto:${CONTACT}`}>{CONTACT}</a> ({CONTACT}).
          </>
        ) : (
          <>Ask the person who invited you, who can pass it to whoever runs curated.</>
        )}{" "}
        You can also complain to the Information Commissioner&apos;s Office (ico.org.uk).
      </>
    ),
  },
];

export default function Privacy() {
  return (
    <main className="safe-top mx-auto min-h-dvh max-w-xl px-6 pb-16 pt-8">
      <Link href="/" aria-label="curated home">
        <Logo size={24} />
      </Link>
      <h1 className="mt-8 font-display text-[36px] leading-tight">privacy</h1>
      <p className="mt-1 text-sm text-mute">Last updated {UPDATED}</p>
      {SECTIONS.map((s) => (
        <section key={s.h} className="mt-7">
          <h2 className="text-[17px] font-medium">{s.h}</h2>
          <div className="mt-2 text-[16px] leading-relaxed text-paper/85">{s.body}</div>
        </section>
      ))}
    </main>
  );
}
