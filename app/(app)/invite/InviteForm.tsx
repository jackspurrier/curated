"use client";

import { useState, useTransition } from "react";
import { inviteFriend } from "@/app/actions";

export function InviteForm() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);

  function share() {
    const url = window.location.origin;
    const text = `Join me on Curated, where we rate albums together: ${url}`;
    if (navigator.share) navigator.share({ title: "Curated", text, url }).catch(() => {});
    else
      navigator.clipboard?.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
  }

  return (
    <div className="mt-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await inviteFriend(email);
            if (res.error) setMsg({ ok: false, text: res.error });
            else {
              setMsg({ ok: true, text: `${email} can now sign in.` });
              setEmail("");
            }
          });
        }}
        className="flex gap-2"
      >
        <label htmlFor="invite" className="sr-only">
          Friend&apos;s email
        </label>
        <input
          id="invite"
          type="email"
          inputMode="email"
          required
          placeholder="friend@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-14 min-w-0 flex-1 rounded-2xl border border-line bg-panel px-4 focus:border-gold focus:outline-none"
        />
        <button disabled={pending} className="h-14 rounded-2xl bg-gold px-5 font-semibold text-ink disabled:opacity-60">
          {pending ? "…" : "Add"}
        </button>
      </form>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-mint" : "text-coral"}`}>{msg.text}</p>}
      <button onClick={share} className="mt-4 h-12 w-full rounded-2xl bg-panel font-medium">
        {copied ? "Link copied" : "Share the Curated link"}
      </button>
    </div>
  );
}
