import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import { currentQuiz } from "@/lib/rounds";
import { PageHead } from "@/components/PageHead";
import { Avatar } from "@/components/Avatar";
import { QuizRun } from "./QuizRun";

export const dynamic = "force-dynamic";

type Score = { user_id: string; score: number; answers: number[]; created_at: string; profiles: { username: string; display_name: string; hue: number } };

export default async function QuizPage() {
  const { supabase, profile } = await getMe();
  const quiz = await currentQuiz(supabase);
  if (!quiz)
    return (
      <main>
        <PageHead title="quiz">It&apos;s written from the records you all rate, so it needs a few more first.</PageHead>
      </main>
    );
  const { data } = await supabase.from("quiz_scores").select("user_id, score, answers, created_at, profiles!quiz_scores_user_id_fkey(username, display_name, hue)").eq("week", quiz.week).order("score", { ascending: false }).order("created_at");
  const scores = (data ?? []) as unknown as Score[];
  const mine = scores.find((s) => s.user_id === profile!.id);
  const qs = quiz.questions;
  return (
    <main className="pb-6">
      <PageHead title="quiz">{qs.length} questions from the crew&apos;s own records. New one every Monday, one go each.</PageHead>
      {!mine ? (
        // The answers stay on the server until you've had your go.
        <QuizRun week={quiz.week} questions={qs.map(({ q, options, img, at }) => ({ q, options, img, at }))} />
      ) : (
        <>
          <p className="mt-6 text-center font-display text-[64px] leading-none tabular-nums">
            {mine.score}
            <span className="text-mute">/{qs.length}</span>
          </p>
          <section className="mt-8 px-5">
            <h2 className="font-display text-[22px]">this week&apos;s table</h2>
            <ol className="mt-1 divide-y divide-line">
              {scores.map((s) => (
                <li key={s.user_id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={s.profiles.display_name} hue={s.profiles.hue} size={32} />
                  <Link href={`/u/${s.profiles.username}`} className="min-w-0 flex-1 truncate">
                    {s.profiles.display_name}
                  </Link>
                  <span className="font-display text-xl tabular-nums">{s.score}</span>
                </li>
              ))}
            </ol>
          </section>
          <section className="mt-8 px-5">
            <h2 className="font-display text-[22px]">the answers</h2>
            <ul className="mt-2 space-y-2.5">
              {qs.map((q, i) => (
                <li key={i} className="rounded-3xl bg-panel p-4">
                  <p className="text-sm text-mute">{q.q}</p>
                  <p className="mt-0.5 font-medium">
                    {mine.answers[i] === q.answer ? "✓ " : "✕ "}
                    {q.options[q.answer]}
                  </p>
                  {mine.answers[i] !== q.answer && <p className="text-sm text-mute">you said {q.options[mine.answers[i]] ?? "nothing"}</p>}
                  <Link href={`/album/${q.album_id}`} className="mt-1 inline-block py-1 text-sm underline underline-offset-2">
                    dig into the record
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
