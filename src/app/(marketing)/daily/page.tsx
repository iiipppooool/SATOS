import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dailyQuestionId, dailyStreak } from "@/lib/daily";
import { utcDay } from "@/lib/domain/entitlements";
import { getQuestionReveal, getQuestionView } from "@/lib/question-view";
import { SECTION_LABEL } from "@/lib/domain/enums";
import { DailyQuestion } from "./question";
import { buttonClass } from "@/components/ui";

export const metadata = {
  title: "Daily SAT question",
  description: "One Digital SAT practice question a day, with a full explanation.",
};
export const dynamic = "force-dynamic";

export default async function DailyPage() {
  const today = utcDay(new Date());
  const questionId = await dailyQuestionId(today);
  const question = questionId ? await getQuestionView(questionId) : null;

  const user = await getCurrentUser();
  const [answer, streak] = user
    ? await Promise.all([
        prisma.dailyAnswer.findUnique({ where: { userId_day: { userId: user.id, day: today } } }),
        dailyStreak(user.id, today),
      ])
    : [null, 0];
  // A returning visitor who already answered sees the explanation straight away.
  const reveal = answer && questionId ? await getQuestionReveal(questionId) : null;

  const dateLabel = new Date(`${today}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <p className="text-xs text-text-subtle">{dateLabel}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Daily question</h1>
      {user ? (
        <p className="numeric mt-2 text-sm text-text-muted">
          Your streak: <span className="font-semibold text-accent">{streak}</span>{" "}
          {streak === 1 ? "day" : "days"}
        </p>
      ) : (
        <p className="mt-2 text-sm text-text-muted">
          A new question every day at midnight UTC.{" "}
          <Link href="/signup?next=/daily" className="text-accent hover:underline">
            Sign up
          </Link>{" "}
          to keep a streak.
        </p>
      )}

      {question ? (
        <div className="mt-8">
          <p className="mb-3 text-[11px] text-text-subtle">
            {SECTION_LABEL[question.section]} · {question.skillName}
          </p>
          <DailyQuestion
            questionId={question.id}
            day={today}
            question={{
              stimulus: question.stimulus,
              stimulusTitle: question.stimulusTitle,
              stem: question.stem,
              choices: question.choices,
            }}
            initial={answer && reveal ? { correct: answer.correct, reveal, streak } : null}
            signedIn={Boolean(user)}
          />
        </div>
      ) : (
        <p className="mt-8 text-sm text-text-muted">No question today. Check back tomorrow.</p>
      )}

      <div className="mt-12 rounded-[var(--radius-card)] border bg-surface p-5">
        <p className="text-sm font-medium">Want more than one a day?</p>
        <p className="mt-1 text-xs text-text-muted">
          Drill any skill in the question bank, or play a round of Blitz.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={user ? "/practice" : "/question-bank"} className={buttonClass("primary", "sm")}>
            Question bank
          </Link>
          <Link href={user ? "/blitz" : "/leaderboard"} className={buttonClass("secondary", "sm")}>
            Blitz
          </Link>
        </div>
      </div>
    </div>
  );
}
