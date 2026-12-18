"use client";

import { useEffect, useState, useTransition } from "react";
import { report, type ReportReason } from "@/app/actions";

const REASONS: [ReportReason, string][] = [
  ["harassment", "Harassment or bullying"],
  ["inappropriate", "Offensive or inappropriate"],
  ["spam", "Spam"],
  ["impersonation", "Pretending to be someone"],
  ["other", "Something else"],
];

/** Report a person, a review or a reply. Reports go to whoever runs this curated. */
export function ReportSheet({
  what,
  targetUser,
  logId,
  commentId,
  onClose,
}: {
  what: string;
  targetUser?: string | null;
  logId?: string | null;
  commentId?: string | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`Report ${what}`}>
      <button aria-label="Close" className="absolute inset-0 animate-fade bg-paper/25 backdrop-blur-sm" onClick={onClose} />
      <div className="safe-bottom relative w-full max-w-xl animate-rise rounded-t-[20px] bg-panel px-5 pt-3">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        {done ? (
          <div className="py-8 text-center">
            <p className="font-display text-[24px]">thanks for telling us.</p>
            <p className="mt-1 text-mute">It&apos;s been passed on privately. If someone&apos;s bothering you, you can also block them from their profile.</p>
            <button onClick={onClose} className="mt-5 h-12 w-full rounded-full border border-line">
              Done
            </button>
          </div>
        ) : (
          <>
            <p className="font-display text-[22px]">report {what}</p>
            <p className="text-sm text-mute">Only the person who runs curated sees this. They won&apos;t be told it was you.</p>
            <div className="mt-4 space-y-1.5">
              {REASONS.map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setReason(k)}
                  aria-pressed={reason === k}
                  className={`flex h-12 w-full items-center rounded-xl px-4 text-left text-[15px] ${reason === k ? "bg-paper text-ink" : "border border-line"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label htmlFor="rnote" className="sr-only">
              Anything else
            </label>
            <textarea
              id="rnote"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything else? (optional)"
              className="mt-3 w-full resize-none rounded-xl border border-line bg-ink p-3 focus:border-paper focus:outline-none"
            />
            {error && <p className="mt-2 text-sm text-coral">{error}</p>}
            <button
              disabled={!reason || pending}
              onClick={() =>
                start(async () => {
                  const res = await report({ targetUser, logId, commentId, reason: reason!, note });
                  if ("error" in res && res.error) setError(res.error);
                  else setDone(true);
                })
              }
              className="mt-3 h-14 w-full rounded-full bg-paper font-medium text-ink disabled:opacity-40"
            >
              {pending ? "Sending…" : "Send report"}
            </button>
            <div className="h-3" />
          </>
        )}
      </div>
    </div>
  );
}
