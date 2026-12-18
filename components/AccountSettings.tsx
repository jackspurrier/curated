"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteAccount, setBlock } from "@/app/actions";
import { Avatar } from "./Avatar";

type Person = { id: string; display_name: string; hue: number };

/** The bottom of your own profile: blocked people, privacy, sign out, and deleting your account. */
export function AccountSettings({ blocked }: { blocked: Person[] }) {
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [list, setList] = useState(blocked);
  const [pending, start] = useTransition();

  return (
    <section className="mx-5 mt-12 border-t border-line pt-5 text-sm">
      {list.length > 0 && (
        <div className="mb-6">
          <p className="text-mute">blocked</p>
          <ul className="mt-2 space-y-2">
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <Avatar name={p.display_name} hue={p.hue} size={28} />
                <span className="flex-1">{p.display_name}</span>
                <button
                  onClick={() =>
                    start(async () => {
                      await setBlock(p.id, false);
                      setList((l) => l.filter((x) => x.id !== p.id));
                    })
                  }
                  className="h-8 rounded-full border border-line px-3"
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between">
        <Link href="/privacy" className="text-mute underline underline-offset-2">
          Privacy policy
        </Link>
        <form action="/auth/signout" method="post">
          <button className="text-mute">Sign out</button>
        </form>
      </div>

      {deleting ? (
        <form
          className="mt-6 rounded-2xl border border-coral/40 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            start(async () => {
              const res = await deleteAccount(confirm);
              if (res?.error) setError(res.error);
            });
          }}
        >
          <p className="text-[15px]">Delete your account?</p>
          <p className="mt-1 text-mute">
            This removes your profile, ratings, reviews, replies, reactions, crates and selectors for good, and takes your email off the invite list. It can&apos;t be undone.
          </p>
          <label htmlFor="confirm-delete" className="mt-3 block text-mute">
            Type <b className="text-paper">delete</b> to confirm
          </label>
          <input
            id="confirm-delete"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoCapitalize="none"
            autoComplete="off"
            className="mt-1 h-11 w-full rounded-full border border-line bg-ink px-4 focus:border-paper focus:outline-none"
          />
          {error && <p className="mt-2 text-coral">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setDeleting(false)} className="h-11 flex-1 rounded-full border border-line">
              Keep my account
            </button>
            <button disabled={pending || confirm.trim().toLowerCase() !== "delete"} className="h-11 flex-1 rounded-full bg-coral font-medium text-white disabled:opacity-40">
              {pending ? "Deleting…" : "Delete forever"}
            </button>
          </div>
        </form>
      ) : (
        <button onClick={() => setDeleting(true)} className="mt-6 text-mute">
          Delete my account
        </button>
      )}
    </section>
  );
}
