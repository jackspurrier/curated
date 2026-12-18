"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const icons = {
  feed: (
    <path d="M4 5h16M4 12h16M4 19h10" strokeWidth="2" strokeLinecap="round" fill="none" stroke="currentColor" />
  ),
  search: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </g>
  ),
  bell: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2.2 2.2 0 004 0" />
    </g>
  ),
  me: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2" />
    </g>
  ),
};

export function TabBar({ username, unread = 0 }: { username: string; unread?: number }) {
  const path = usePathname();
  const tabs = [
    { href: "/", label: "Friends", icon: icons.feed, active: path === "/" },
    { href: "/search", label: "Search", icon: icons.search, active: path.startsWith("/search") },
    { href: "/activity", label: "Activity", icon: icons.bell, active: path.startsWith("/activity"), badge: path.startsWith("/activity") ? 0 : unread },
    { href: `/u/${username}`, label: "You", icon: icons.me, active: path === `/u/${username}` },
  ];
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-ink/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-stretch justify-around px-2 pt-1.5">
        {tabs.slice(0, 2).map((t) => (
          <Tab key={t.href} {...t} />
        ))}
        <Link
          href="/search?log=1"
          aria-label="Log an album"
          className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-gold text-ink shadow-[0_8px_30px_-6px_rgba(255,180,61,.6)] transition active:scale-95"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </Link>
        {tabs.slice(2).map((t) => (
          <Tab key={t.href} {...t} />
        ))}
      </div>
    </nav>
  );
}

function Tab({ href, label, icon, active, badge = 0 }: { href: string; label: string; icon: React.ReactNode; active: boolean; badge?: number }) {
  return (
    <Link
      href={href}
      className={`flex min-w-[64px] flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition ${
        active ? "text-paper" : "text-mute"
      }`}
    >
      <span className="relative">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          {icon}
        </svg>
        {badge > 0 && (
          <span className="absolute -right-2 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-ink ring-2 ring-ink">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      {label}
      {badge > 0 && <span className="sr-only">, {badge} new</span>}
    </Link>
  );
}
