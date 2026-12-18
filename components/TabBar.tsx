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
  saved: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 10h17v9.5a1 1 0 01-1 1h-15a1 1 0 01-1-1z" />
      <path d="M6.5 10V5.5M10 10V4M13.5 10V5M17 10V6" />
      <path d="M9.5 14.5h5" />
    </g>
  ),
  bell: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 13.5l2.6-7.2A1.5 1.5 0 017.5 5.3h9a1.5 1.5 0 011.4 1l2.6 7.2V18a1.5 1.5 0 01-1.5 1.5h-14A1.5 1.5 0 013.5 18z" />
      <path d="M3.5 13.5H8l1.2 2h5.6l1.2-2h4.5" />
    </g>
  ),
  me: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2" />
    </g>
  ),
};

export function TabBar({ username, unread = 0, adminPending = 0 }: { username: string; unread?: number; adminPending?: number }) {
  const path = usePathname();
  const tabs = [
    { href: "/", label: "home", icon: icons.feed, active: path === "/" },
    { href: "/search", label: "dig", icon: icons.search, active: path.startsWith("/search") },
    { href: "/listen", label: "crate", icon: icons.saved, active: path.startsWith("/listen") },
    { href: "/activity", label: "inbox", icon: icons.bell, active: path.startsWith("/activity"), badge: path.startsWith("/activity") ? 0 : unread },
    { href: `/u/${username}`, label: "you", icon: icons.me, active: path === `/u/${username}`, badge: path === `/u/${username}` ? 0 : adminPending },
  ];
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-stretch justify-around px-2 pt-1.5">
        {tabs.map((t) => (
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
      className={`flex min-w-[56px] flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition ${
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
