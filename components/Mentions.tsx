"use client";

import Link from "next/link";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "./Avatar";
import { OG } from "./OG";

export type Friend = { id: string; username: string; display_name: string; hue: number; og?: boolean; resident?: boolean; vip?: boolean; };

let cache: Promise<Friend[]> | null = null;

/** Everyone in the group, fetched once per visit. */
export function useFriends() {
  const [friends, setFriends] = useState<Friend[]>([]);
  useEffect(() => {
    cache ??= Promise.resolve(createClient().from("profiles").select("id, username, display_name, hue, og, resident, vip").order("display_name"))
      .then(({ data }) => (data ?? []) as Friend[])
      .catch(() => {
        cache = null;
        return [];
      });
    let live = true;
    cache.then((f) => live && setFriends(f));
    return () => {
      live = false;
    };
  }, []);
  return friends;
}

type Props = {
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  id?: string;
  placeholder?: string;
  className?: string;
  rows?: number;
  autoFocus?: boolean;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => void;
  /** Where the suggestions open: above for boxes pinned to the bottom of the screen. */
  pop?: "up" | "down";
};

/**
 * A text box that suggests friends after you type "@", and fills in their username.
 */
export const MentionField = forwardRef<HTMLTextAreaElement | HTMLInputElement, Props>(function MentionField(
  { value, onChange, multiline, pop = "down", onKeyDown, ...rest },
  ref
) {
  const friends = useFriends();
  const el = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  useImperativeHandle(ref, () => el.current!);
  const [query, setQuery] = useState<{ start: number; text: string } | null>(null);
  const [active, setActive] = useState(0);

  function detect(v: string, caret: number) {
    const before = v.slice(0, caret);
    const m = before.match(/(^|\s)@([a-z0-9_]{0,20})$/i);
    setQuery(m ? { start: caret - m[2].length - 1, text: m[2].toLowerCase() } : null);
    setActive(0);
  }

  const matches = query
    ? friends.filter((f) => f.username.startsWith(query.text) || f.display_name.toLowerCase().startsWith(query.text)).slice(0, 5)
    : [];

  function pick(f: Friend) {
    if (!query || !el.current) return;
    const caret = el.current.selectionStart ?? value.length;
    const next = value.slice(0, query.start) + "@" + f.username + " " + value.slice(caret);
    onChange(next);
    setQuery(null);
    const pos = query.start + f.username.length + 2;
    requestAnimationFrame(() => {
      el.current?.focus();
      el.current?.setSelectionRange(pos, pos);
    });
  }

  const shared = {
    ref: el,
    value,
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      onChange(e.target.value);
      detect(e.target.value, e.target.selectionStart ?? e.target.value.length);
    },
    onBlur: () => setTimeout(() => setQuery(null), 150),
    onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (matches.length) {
        if (e.key === "ArrowDown") return e.preventDefault(), setActive((a) => (a + 1) % matches.length);
        if (e.key === "ArrowUp") return e.preventDefault(), setActive((a) => (a - 1 + matches.length) % matches.length);
        if (e.key === "Enter" || e.key === "Tab") return e.preventDefault(), pick(matches[active]);
        if (e.key === "Escape") return setQuery(null);
      }
      onKeyDown?.(e);
    },
    autoCapitalize: "sentences",
    ...rest,
  };

  return (
    <div className="relative min-w-0 flex-1">
      {multiline ? <textarea {...shared} /> : <input {...shared} />}
      {matches.length > 0 && (
        <ul
          role="listbox"
          aria-label="Tag a curator"
          className={`absolute left-0 right-0 z-40 overflow-hidden rounded-xl border border-line bg-panel shadow-[0_12px_32px_-12px_rgba(0,0,0,.25)] ${
            pop === "up" ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          {matches.map((f, i) => (
            <li key={f.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(f)}
                className={`flex h-12 w-full items-center gap-3 px-3 text-left ${i === active ? "bg-ink" : ""}`}
              >
                <Avatar name={f.display_name} hue={f.hue} size={28} />
                <span className="min-w-0 flex-1 truncate text-[15px]">
                  {f.display_name}
                  <OG on={f.og} resident={f.resident} vip={f.vip} />
                </span>
                <span className="text-sm text-mute">@{f.username}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

/** Text with @usernames turned into links to their profiles. */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const parts = text.split(/(@[a-z0-9_]{2,20})/gi);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        /^@[a-z0-9_]{2,20}$/i.test(p) ? (
          <Link key={i} href={`/u/${p.slice(1).toLowerCase()}`} className="font-medium text-paper underline decoration-line underline-offset-2" onClick={(e) => e.stopPropagation()}>
            {p}
          </Link>
        ) : (
          p
        )
      )}
    </span>
  );
}
