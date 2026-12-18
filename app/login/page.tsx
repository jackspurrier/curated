"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Mark } from "@/components/Mark";

const COVERS = [
  ["#ff5c4d", "#ffb43d"],
  ["#5be0a8", "#1d6b52"],
  ["#7b6cff", "#ff8fd1"],
  ["#ffb43d", "#ff5c4d"],
  ["#2a2832", "#8d8a99"],
  ["#ff8fd1", "#ffb43d"],
];

export default function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const [code, setCode] = useState("");

  // Typing the code works even inside the home-screen app, where links open Safari instead.
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) setMessage("That code didn't work. Check it, or ask for a new one.");
    else window.location.href = "/";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createClient();
    const { data: invited } = await supabase.rpc("is_invited", { check_email: email });
    if (!invited) {
      setState("error");
      setMessage("Curated is invite-only. Ask a friend who's already in to add your email.");
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setState("error");
      setMessage(error.message);
    } else setState("sent");
  }

  return (
    <main className="safe-top relative flex min-h-dvh flex-col overflow-hidden px-6">
      {/* A shelf of abstract sleeves as the hero */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[48vh] overflow-hidden" aria-hidden>
        <div className="absolute -left-10 top-10 flex rotate-[-8deg] gap-3">
          {[...COVERS, ...COVERS].map(([a, b], i) => (
            <div
              key={i}
              className="h-36 w-36 shrink-0 rounded-md shadow-2xl"
              style={{ background: `radial-gradient(circle at ${30 + (i * 17) % 50}% ${30 + (i * 23) % 40}%, ${a}, ${b})` }}
            />
          ))}
        </div>
        <div className="absolute -left-24 top-52 flex rotate-[-8deg] gap-3 opacity-60">
          {[...COVERS].reverse().concat(COVERS).map(([a, b], i) => (
            <div key={i} className="h-28 w-28 shrink-0 rounded-md" style={{ background: `linear-gradient(${i * 40}deg, ${a}, ${b})` }} />
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-ink/40 to-ink" />
      </div>

      <div className="relative mt-[40vh] flex flex-1 flex-col">
        <div className="flex items-center gap-2">
          <Mark size={30} />
          <span className="text-sm font-semibold tracking-wide text-mute">Curated</span>
        </div>
        <h1 className="mt-4 font-display text-[44px] leading-[1.02]">
          Every album you love,
          <br />
          <em className="text-gold">shared with friends.</em>
        </h1>

        {state === "sent" ? (
          <div className="mt-8 animate-fade rounded-2xl bg-panel p-5">
            <p className="text-lg font-semibold">Check your email</p>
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
              className="h-14 w-full rounded-2xl border border-line bg-panel px-4 text-paper placeholder:text-mute/70 focus:border-gold focus:outline-none"
            />
            <button
              disabled={state === "sending"}
              className="h-14 w-full rounded-2xl bg-gold font-semibold text-ink transition active:scale-[.98] disabled:opacity-60"
            >
              {state === "sending" ? "Sending…" : "Email me a sign-in link"}
            </button>
            {state === "error" && <p className="text-sm text-coral">{message}</p>}
            <p className="pt-2 text-center text-xs text-mute">No passwords. Invite-only.</p>
          </form>
        )}
      </div>
    </main>
  );
}
