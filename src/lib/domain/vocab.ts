/**
 * Vocabulary review queue.
 *
 * Due cards always come first, oldest due first, because a card that is past
 * due is the one closest to being forgotten. New words are then added up to a
 * daily cap: introducing too many at once is the usual way flashcard habits
 * collapse, since each new word creates several reviews over the next week.
 */

export const NEW_WORDS_PER_DAY = 10;

export interface CardState {
  wordId: string;
  dueAt: Date;
  /** When the card row was first created, to count new words per day. */
  firstSeenAt: Date;
}

export interface QueueResult {
  due: string[];
  fresh: string[];
  /** Words never reviewed, in list order. */
  unseenCount: number;
  newIntroducedToday: number;
}

export function buildVocabQueue(
  wordIds: readonly string[],
  cards: readonly CardState[],
  now: Date,
  newPerDay: number = NEW_WORDS_PER_DAY,
): QueueResult {
  const seen = new Map(cards.map((c) => [c.wordId, c]));
  const known = new Set(wordIds);

  const due = cards
    .filter((c) => known.has(c.wordId) && c.dueAt <= now)
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
    .map((c) => c.wordId);

  const dayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const newIntroducedToday = cards.filter((c) => c.firstSeenAt.getTime() >= dayStart).length;

  const unseen = wordIds.filter((id) => !seen.has(id));
  const allowance = Math.max(0, newPerDay - newIntroducedToday);

  return {
    due,
    fresh: unseen.slice(0, allowance),
    unseenCount: unseen.length,
    newIntroducedToday,
  };
}

/** The four buttons, mapped onto the scheduler's 0-5 grade scale. */
export const VOCAB_GRADES = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
} as const;

export type VocabGrade = keyof typeof VOCAB_GRADES;
