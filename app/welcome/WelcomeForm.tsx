"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProfile } from "@/app/actions";

export function WelcomeForm({
  profile,
  editing,
}: {
  profile: { username: string; display_name: string; bio: string };
  editing: boolean;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const field = "h-14 w-full rounded-2xl border border-line bg-panel px-4 focus:border-gold focus:outline-none";

  return (
    <form
      action={(form) =>
        start(async () => {
          const res = await updateProfile(form);
          if (res.error) setError(res.error);
          else router.push(editing ? `/u/${res.username}` : "/start");
        })
      }
      className="mt-8 space-y-4"
    >
      <div>
        <label htmlFor="display_name" className="text-sm font-medium text-mute">
          Name
        </label>
        <input id="display_name" name="display_name" defaultValue={profile.display_name} maxLength={40} className={`${field} mt-1.5`} />
      </div>
      <div>
        <label htmlFor="username" className="text-sm font-medium text-mute">
          Username
        </label>
        <div className="relative mt-1.5">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-mute">@</span>
          <input
            id="username"
            name="username"
            defaultValue={profile.username}
            maxLength={20}
            autoCapitalize="none"
            autoCorrect="off"
            className={`${field} pl-9`}
          />
        </div>
      </div>
      <div>
        <label htmlFor="bio" className="text-sm font-medium text-mute">
          Bio <span className="font-normal">(optional)</span>
        </label>
        <textarea
          id="bio"
          name="bio"
          defaultValue={profile.bio}
          maxLength={160}
          rows={2}
          placeholder="Shoegaze, Sunday jazz, anything Burial touched"
          className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-panel p-4 focus:border-gold focus:outline-none"
        />
      </div>
      {error && <p className="text-sm text-coral">{error}</p>}
      <button disabled={pending} className="h-14 w-full rounded-2xl bg-gold font-semibold text-ink disabled:opacity-60">
        {pending ? "Saving…" : editing ? "Save" : "Next: five albums you love"}
      </button>
    </form>
  );
}
