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

/** Questions in one full test: 2 × 27 R&W, 2 × 22 Math. */
export const FULL_TEST_QUESTIONS = { reading_writing: 54, math: 44 } as const;

/**
 * Questions per full test in each domain, from the blueprint weights
 * (R&W 26/28/20/26%, Math 35/35/15/15%), rounded to whole questions.
 */
export const PER_TEST: Record<string, number> = {
  "information-and-ideas": 14,
  "craft-and-structure": 15,
  "expression-of-ideas": 11,
  "standard-english-conventions": 14,
  algebra: 15,
  "advanced-math": 15,
  "problem-solving-and-data-analysis": 7,
  "geometry-and-trigonometry": 7,
};

/** Ceiling, so a huge bank does not produce an unbrowsable list. */
export const MAX_FORMS = 100;

/**
 * How many numbered tests the bank can fill with the right domain mix. The
 * scarcest domain decides: 4,000 Math questions do not make more tests if
 * there are only enough Craft and Structure questions for two.
 */
export function practiceTestCount(domainCounts: Record<string, number>): number {
  const capacity = Object.entries(PER_TEST).map(([domain, need]) =>
    Math.floor((domainCounts[domain] ?? 0) / need),
  );
  return Math.max(1, Math.min(MAX_FORMS, ...capacity));
}

/** Which domain limits the test count, for the admin view. */
export function limitingDomain(domainCounts: Record<string, number>): string {
  let worst = "";
  let worstCap = Infinity;
  for (const [domain, need] of Object.entries(PER_TEST)) {
    const cap = (domainCounts[domain] ?? 0) / need;
    if (cap < worstCap) {
      worstCap = cap;
      worst = domain;
    }
  }
  return worst;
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
