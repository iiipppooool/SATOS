"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { VocabWord } from "@/lib/content/vocabulary";
import type { VocabGrade } from "@/lib/domain/vocab";
import { Badge, Button, Card, CardBody, EmptyState } from "@/components/ui";
import { reviewWordAction } from "./actions";

/** Bold the headword inside its example sentence. */
function Highlighted({ sentence, word }: { sentence: string; word: string }) {
  const index = sentence.toLowerCase().indexOf(word.toLowerCase());
  if (index < 0) return <>{sentence}</>;
  // Extend to the end of the word so "proliferated" is bolded in full.
  let end = index + word.length;
  while (end < sentence.length && /[a-z]/i.test(sentence[end]!)) end += 1;
  return (
    <>
      {sentence.slice(0, index)}
      <strong className="font-semibold text-accent">{sentence.slice(index, end)}</strong>
      {sentence.slice(end)}
    </>
  );
}

const BUTTONS: Array<{ grade: VocabGrade; label: string; hint: string }> = [
  { grade: "again", label: "Again", hint: "Didn't know it" },
  { grade: "hard", label: "Hard", hint: "Got it, slowly" },
  { grade: "good", label: "Good", hint: "Knew it" },
  { grade: "easy", label: "Easy", hint: "Instantly" },
];

export function VocabReview({ items }: { items: Array<{ word: VocabWord; isNew: boolean }> }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const current = items[index];

  if (!current) {
    return (
      <EmptyState
        title="All done for now"
        description="Nothing is due. Come back tomorrow for your next reviews and new words."
        action={
          index > 0 ? (
            <Button size="sm" onClick={() => router.refresh()}>
              Refresh
            </Button>
          ) : undefined
        }
      />
    );
  }

  function grade(g: VocabGrade) {
    setError(null);
    startTransition(async () => {
      const res = await reviewWordAction({ wordId: current!.word.id, grade: g });
      if (!res.ok) {
        setError(res.error ?? "Could not save that review.");
        return;
      }
      setFlipped(false);
      setIndex((i) => i + 1);
    });
  }

  return (
    <Card>
      <CardBody className="space-y-5">
        <div className="flex items-center justify-between text-[11px] text-text-subtle">
          <span className="numeric">
            {index + 1} of {items.length}
          </span>
          {current.isNew ? <Badge tone="accent">New word</Badge> : <Badge>Review</Badge>}
        </div>

        <div className="py-4 text-center">
          <p className="text-3xl font-semibold tracking-tight">{current.word.word}</p>
          <p className="mt-1 text-xs italic text-text-subtle">{current.word.pos}</p>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-text-muted">
            <Highlighted sentence={current.word.sentence} word={current.word.word} />
          </p>
        </div>

        {flipped ? (
          <>
            <p className="mx-auto max-w-xl rounded-[var(--radius-control)] bg-bg-sunken p-4 text-center text-sm text-text-base">
              {current.word.definition}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BUTTONS.map((b) => (
                <button
                  key={b.grade}
                  type="button"
                  disabled={pending}
                  onClick={() => grade(b.grade)}
                  className="rounded-[var(--radius-control)] border px-3 py-2 text-left transition-colors hover:bg-surface-hover disabled:opacity-50"
                >
                  <span className="block text-xs font-medium">{b.label}</span>
                  <span className="block text-[11px] text-text-subtle">{b.hint}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center">
            <Button variant="primary" onClick={() => setFlipped(true)}>
              Show meaning
            </Button>
            <p className="mt-2 text-[11px] text-text-subtle">
              Work out the meaning from the sentence first.
            </p>
          </div>
        )}
        {error ? <p role="alert" className="text-xs text-wrong">{error}</p> : null}
      </CardBody>
    </Card>
  );
}
