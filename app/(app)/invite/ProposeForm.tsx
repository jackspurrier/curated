"use client";

import { useState, useTransition } from "react";
import { proposeInvite } from "@/app/actions";

/** Propose someone: their name and why are shown to curators, their email only to the admin. */
export function ProposeForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const field = "h-12 w-full border-0 border-b border-line bg-transparent px-0 text-[16px] placeholder:text-mute/70 focus:border-paper focus:outline-none";

  return (
    <form
      className="mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const res = await proposeInvite(name, email, note);
          if (res.error) setMsg({ ok: false, text: res.error });
          else {
            setMsg({ ok: true, text: `${name.split(" ")[0]} is proposed. Jack will see it, and curators can back them.` });
            setName("");
            setEmail("");
            setNote("");
          }
        });
      }}
    >
      <label htmlFor="pname" className="sr-only">
        Their name
      </label>
      <input id="pname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Their name" maxLength={80} required className={field} />
      <label htmlFor="pemail" className="sr-only">
        Their email (private)
      </label>
      <input
        id="pemail"
        type="email"
        inputMode="email"
        autoCapitalize="none"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Their email (only Jack sees it)"
        required
        className={field}
      />
      <label htmlFor="pnote" className="sr-only">
        Reason
      </label>
      <textarea
        id="pnote"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Reason: why they'd make a good curator"
        maxLength={300}
        rows={2}
        required
        className="mt-1 w-full resize-none border-0 border-b border-line bg-transparent px-0 py-3 text-[16px] placeholder:text-mute/70 focus:border-paper focus:outline-none"
      />
      <button disabled={pending} className="mt-4 h-12 w-full rounded-full bg-paper font-medium text-ink disabled:opacity-50">
        {pending ? "Proposing…" : "Propose"}
      </button>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-paper" : "text-coral"}`}>{msg.text}</p>}
    </form>
  );
}
