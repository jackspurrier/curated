"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const icons = {
  feed: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* a circle of people */}
      <circle cx="12" cy="4.6" r="2" />
      <circle cx="19.2" cy="9.8" r="2" />
      <circle cx="16.5" cy="18.4" r="2" />
      <circle cx="7.5" cy="18.4" r="2" />
      <circle cx="4.8" cy="9.8" r="2" />
    </g>
  ),
  search: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* the needle dropping on a record */}
      <circle cx="10" cy="13.5" r="7.2" />
      <circle cx="10" cy="13.5" r="1.4" />
      <path d="M20 3v7.5l-5.2 4.4" />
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
      {/* a megaphone */}
      <path d="M4 10v4h3.5l9 4.5v-13l-9 4.5z" />
      <path d="M8 14.5l1.2 5h2.3l-1-3.8M20 10v4" />
    </g>
  ),
  me: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* records on a shelf */}
      <path d="M3 20.5h18" />
      <path d="M5 4.5v12.5M9 4.5v12.5M13 4.5v12.5" />
      <path d="M16.2 5l3.6 11.8" />
    </g>
  ),
};

export function TabBar({ username, unread = 0, adminPending = 0 }: { username: string; unread?: number; adminPending?: number }) {
  const path = usePathname();
  const tabs = [
    { href: "/", label: "cypher", icon: icons.feed, active: path === "/" },
    { href: "/search", label: "dig", icon: icons.search, active: path.startsWith("/search") },
    { href: "/listen", label: "crate", icon: icons.saved, active: path.startsWith("/listen") },
    { href: "/activity", label: "shouts", icon: icons.bell, active: path.startsWith("/activity"), badge: path.startsWith("/activity") ? 0 : unread },
    { href: `/u/${username}`, label: "shelf", icon: icons.me, active: path === `/u/${username}`, badge: path === `/u/${username}` ? 0 : adminPending },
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
