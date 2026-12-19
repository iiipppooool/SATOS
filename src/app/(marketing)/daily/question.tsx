"use client";

import { useState, useTransition } from "react";
import { AnswerChoices, type ChoiceOption } from "@/components/answer-choices";
import { Stimulus } from "@/components/stimulus";
import { Button, Notice } from "@/components/ui";
import type { QuestionReveal } from "@/lib/question-view";
import { answerDailyAction } from "./actions";
import { ReportQuestion } from "@/components/report-question";

interface Result {
  correct: boolean;
  reveal: QuestionReveal;
  streak?: number;
}

export function DailyQuestion({
  questionId,
  day,
  question,
  initial,
  signedIn,
}: {
  questionId: string;
  day: string;
  question: {
    stimulus: string | null;
    stimulusTitle: string | null;
    stem: string;
    choices: ChoiceOption[];
  };
  initial: Result | null;
  signedIn: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [eliminated, setEliminated] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<Result | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      const res = await answerDailyAction({ day, choiceId: selected });
      if (!res.ok || !res.reveal || res.correct === undefined) {
        setError(res.error ?? "Something went wrong.");
        return;
      }
      setResult({ correct: res.correct, reveal: res.reveal, streak: res.streak });
    });
  }

  return (
    <div className="space-y-5">
      {question.stimulus ? (
        <Stimulus title={question.stimulusTitle} text={question.stimulus} />
      ) : null}
      <p className="text-sm leading-relaxed text-text-base">{question.stem}</p>

      <AnswerChoices
        choices={question.choices}
        selectedId={selected}
        eliminated={eliminated}
        reveal={result?.reveal.choices}
        disabled={Boolean(result) || pending}
        onSelect={setSelected}
        onToggleEliminate={(id) =>
          setEliminated((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })
        }
      />

      {error ? (
        <Notice tone="warning" role="alert">
          {error}
        </Notice>
      ) : null}

      {result ? (
        <div className="space-y-3" aria-live="polite">
          <p className={result.correct ? "text-sm font-semibold text-correct" : "text-sm font-semibold text-wrong"}>
            {initial && result === initial
              ? `You already answered today and got it ${result.correct ? "right" : "wrong"}.`
              : result.correct
                ? "Correct."
                : "Not this time."}
            {signedIn && result.streak !== undefined
              ? ` Streak: ${result.streak} ${result.streak === 1 ? "day" : "days"}.`
              : ""}
          </p>
          <div className="rounded-[var(--radius-control)] bg-bg-sunken p-4 text-xs leading-relaxed text-text-muted whitespace-pre-line">
            {result.reveal.explanation}
          </div>
          {signedIn ? <ReportQuestion questionId={questionId} /> : null}
        </div>
      ) : (
        <Button variant="primary" onClick={submit} disabled={!selected || pending}>
          {pending ? "Checking..." : "Check answer"}
        </Button>
      )}
    </div>
  );
}
