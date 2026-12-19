/**
 * Numbered practice tests ("forms").
 *
 * A form is not stored: it is a seed. Practice Test 3 is built by the same
 * exam engine as any other exam, but with a seeded random generator, so it is
 * the same set of questions for every student and every attempt. That keeps
 * "I scored 1380 on Test 3" meaningful and comparable.
 *
 * The number of forms is derived from the size of the bank, never typed in, so
 * the collection grows on its own as questions are added and the product never
 * advertises more distinct tests than it can actually build.
 */

/** Operational questions in one full test: 2 x 27 R&W, 2 x 22 Maths. */
export const FULL_TEST_QUESTIONS = { reading_writing: 54, math: 44 } as const;

/** Ceiling, so a huge bank does not produce an unbrowsable list. */
export const MAX_FORMS = 60;

export function practiceTestCount(rwQuestions: number, mathQuestions: number): number {
  const byRw = Math.floor(rwQuestions / FULL_TEST_QUESTIONS.reading_writing);
  const byMath = Math.floor(mathQuestions / FULL_TEST_QUESTIONS.math);
  return Math.max(1, Math.min(MAX_FORMS, byRw, byMath));
}

/** Deterministic 32-bit PRNG. Small, fast and good enough for shuffling. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable string hash (FNV-1a), used to give each question a home form. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Which form a question "belongs" to. A form draws its own questions first and
 * only borrows from other forms' slices when its slice runs short, which keeps
 * overlap between tests as low as the bank allows.
 */
export function homeForm(questionId: string, formCount: number): number {
  return (hashString(questionId) % Math.max(1, formCount)) + 1;
}

export function shuffleWith<T>(items: T[], random: () => number): void {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
}

/** Seed for one module of one form, so each module draws independently. */
export function moduleSeed(form: number, slot: string, tier: string): number {
  return hashString(`form:${form}:${slot}:${tier}`);
}

export interface FormRef {
  form: number;
  formCount: number;
}

/**
 * Whether a plan may start form n. Free accounts get the first `limit` forms
 * (and may retake them); null means unlimited.
 */
export function canStartForm(form: number, limit: number | null): boolean {
  return limit === null || form <= limit;
}

/** Read the form back out of a stored session config, if it has one. */
export function formFromConfig(config: string | null | undefined): FormRef | null {
  if (!config) return null;
  try {
    const parsed = JSON.parse(config) as { form?: Partial<FormRef> };
    const form = parsed.form;
    if (form && Number.isInteger(form.form) && Number.isInteger(form.formCount)) {
      return { form: form.form!, formCount: form.formCount! };
    }
  } catch {
    // Malformed or legacy config: not a numbered test.
  }
  return null;
}
