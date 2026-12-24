"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markQuiz } from "@/app/play";

export function QuizRun({ week, questions }: { week: string; questions: { q: string; options: string[]; img?: string; at?: [number, number] }[] }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const i = answers.length;
  const q = questions[i];

  function send(all: number[]) {
    setError("");
    start(async () => {
      const r = await markQuiz(week, all).catch(() => ({ error: "That didn't save. Try again." }));
      if ("error" in r && r.error) return setError(r.error);
      router.refresh();
    });
  }
  function answer(n: number) {
    const all = [...answers, n];
    setAnswers(all);
    if (all.length === questions.length) send(all);
  }

  return (
    <div className="mt-5 px-5">
      <div className="flex gap-1" aria-hidden>
        {questions.map((_, k) => (
          <span key={k} className={`h-1.5 flex-1 ${k < i ? "bg-paper" : "bg-line"}`} />
        ))}
      </div>
      {q ? (
        <div key={i} className="animate-fade">
          <p className="mt-5 text-sm text-mute">
            {i + 1} of {questions.length}
          </p>
          <p className="mt-1 font-display text-[26px] leading-tight">{q.q}</p>
          {q.img && (
            <div className="mt-4 aspect-square overflow-hidden rounded-md bg-panel">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={q.img} alt="A close-up of a record sleeve" className="h-full w-full object-cover" style={{ transform: "scale(4.5)", transformOrigin: `${q.at?.[0] ?? 50}% ${q.at?.[1] ?? 50}%` }} />
            </div>
          )}
          <div className="mt-4 space-y-2">
            {q.options.map((o, n) => (
              <button key={n} onClick={() => answer(n)} className="min-h-14 w-full rounded-2xl bg-panel px-4 py-3 text-left active:bg-line">
                {o}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="py-14 text-center">
          <p className="text-mute">{busy ? "Marking…" : error || "Done."}</p>
          {error && (
            <button onClick={() => send(answers)} className="mt-4 h-12 rounded-full bg-paper px-6 text-ink">
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
