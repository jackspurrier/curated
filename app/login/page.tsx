"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Mark";

export default function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const [code, setCode] = useState("");
  const [deleted, setDeleted] = useState(false);
  const [next, setNext] = useState("/");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setDeleted(q.has("deleted"));
    const n = q.get("next");
    if (n && n.startsWith("/") && !n.startsWith("//")) setNext(n);
  }, []);

  // Typing the code works even inside the home-screen app, where links open Safari instead.
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) setMessage("That code didn't work. Check it, or ask for a new one.");
    else window.location.href = next;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createClient();
    const { data: invited } = await supabase.rpc("is_invited", { check_email: email });
    if (!invited) {
      setState("error");
      setMessage("curated is invite-only. Ask a curator who's already in to add your email.");
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setState("error");
      setMessage(error.message);
    } else setState("sent");
  }

  return (
    <main className="safe-top mx-auto flex min-h-dvh max-w-md flex-col px-7">
      <div className="pt-8">
        <Logo size={30} />
      </div>

      <div className="flex flex-1 flex-col justify-end pb-14">
        <h1 className="font-display text-[40px] leading-[1.04]">
          albums, rated
          <br />
          by people you trust.
        </h1>
        <p className="mt-4 max-w-[30ch] text-[17px] leading-snug text-mute">A small, private place to rate what you listen to and talk about it with fellow curators.</p>

        {deleted && <p className="mt-6 rounded-xl bg-panel px-4 py-3 text-sm text-mute">Your account and everything you posted has been deleted.</p>}

        {state === "sent" ? (
          <div className="mt-8 animate-fade rounded-2xl bg-panel p-5">
            <p className="text-lg font-medium">Check your email</p>
            <p className="mt-1 text-mute">
              We sent a sign-in link to <span className="text-paper">{email}</span>. Tap it, or type the code from the email.
            </p>
            <form onSubmit={verify} className="mt-4 flex gap-2">
              <label htmlFor="code" className="sr-only">
                Sign-in code
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-ink px-4 tracking-[.3em] focus:border-gold focus:outline-none"
              />
              <button className="h-12 rounded-xl bg-gold px-5 font-semibold text-ink">Go</button>
            </form>
            {message && <p className="mt-2 text-sm text-coral">{message}</p>}
            <button className="mt-4 text-sm text-gold" onClick={() => { setState("idle"); setMessage(""); }}>
              Use a different email
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-3">
            <label htmlFor="email" className="sr-only">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-14 w-full border-0 border-b border-paper bg-transparent px-0 text-[18px] text-paper placeholder:text-mute/70 focus:outline-none"
            />
            <button
              disabled={state === "sending"}
              className="mt-4 h-14 w-full rounded-full bg-paper font-medium text-ink transition active:scale-[.98] disabled:opacity-60"
            >
              {state === "sending" ? "Sending…" : "Email me a sign-in link"}
            </button>
            {state === "error" && <p className="text-sm text-coral">{message}</p>}
            <p className="pt-2 text-center text-xs text-mute">
              no passwords · invite only ·{" "}
              <a href="/privacy" className="underline underline-offset-2">
                privacy
              </a>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
