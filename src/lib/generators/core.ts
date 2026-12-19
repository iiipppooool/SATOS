import { mulberry32, hashString, shuffleWith } from "../domain/forms";
import type { SeedQuestion } from "../content/types";
import { gradeTypedAnswer } from "../content/types";

/**
 * Parameterised question generators.
 *
 * A generator does three separate things, and the separation is the point:
 *
 *   sample  picks parameters (and may reject a draw that would be degenerate),
 *   build   writes the question, the options and the explanation,
 *   verify  re-checks the finished item *from the parameters*, by a different
 *           route from the one build used to compute the key.
 *
 * verify typically substitutes every option back into the original problem
 * and requires that exactly one satisfies it. A bug in build therefore shows
 * up as a verification failure instead of a wrong answer key in front of a
 * student.
 */

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  chance(p: number): boolean;
  shuffle<T>(items: T[]): T[];
}

export function makeRng(seed: number): Rng {
  const next = mulberry32(seed);
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)]!,
    chance: (p) => next() < p,
    shuffle: (items) => {
      shuffleWith(items, next);
      return items;
    },
  };
}

export interface DraftChoice {
  text: string;
  correct: boolean;
  distractorType?: string;
  rationale: string;
}

export interface Draft {
  format: "mcq" | "spr";
  stem: string;
  stimulus?: string;
  stimulusTitle?: string;
  /** Unordered; the pipeline shuffles and labels them. */
  choices?: DraftChoice[];
  /** Accepted typed answers for spr. */
  answers?: string[];
  explanation: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export interface GeneratorMeta {
  patternName: string;
  concept: string;
  recognitionCues: string[];
  fastestMethod: string;
  alternativeMethod?: string;
  commonTraps: string[];
  expectedSeconds: number;
}

export interface Generator<P> {
  id: string;
  /** Bump when output changes; questions are keyed by id and version. */
  version: number;
  skillId: string;
  meta: GeneratorMeta;
  sample(r: Rng): P | null;
  /** Distinct parameter sets must have distinct keys. */
  key(p: P): string;
  build(p: P, r: Rng): Draft;
  /** Return null when the item is correct, or the reason it is not. */
  verify(p: P, draft: Draft): string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGenerator = Generator<any>;

export interface GeneratedQuestion extends SeedQuestion {
  generatorId: string;
  generatorVersion: string;
  contentHash: string;
}

export interface GateReport {
  generator: string;
  skillId: string;
  accepted: number;
  rejected: Record<string, number>;
  byDifficulty: Record<number, number>;
}

/** Normalise text for duplicate detection: case, spacing and punctuation. */
export function normaliseForHash(text: string): string {
  // Keep every mathematical symbol: "x + 3" and "x − 3" are different options.
  return text.toLowerCase().replace(/[−–]/g, "-").replace(/\s+/g, " ").replace(/[.?!]+$/, "").trim();
}

export function contentHash(d: Pick<Draft, "stem" | "stimulus" | "choices" | "answers">): string {
  const options = (d.choices ?? []).map((c) => normaliseForHash(c.text)).sort();
  const body = [normaliseForHash(d.stimulus ?? ""), normaliseForHash(d.stem), ...options, ...(d.answers ?? [])].join("|");
  return hashString(body).toString(36) + "-" + hashString(`salt:${body}`).toString(36);
}

/** Grid-in rules: at most 5 characters, 6 with a minus sign. */
export function fitsGridIn(answer: string): boolean {
  const max = answer.startsWith("-") ? 6 : 5;
  return answer.length <= max && /^-?(\d+|\d*\.\d+|\d+\/\d+)$/.test(answer);
}

const LABELS = ["A", "B", "C", "D"] as const;

/** Run the shared gates that do not depend on the generator. */
export function sharedGates(d: Draft): string | null {
  if (d.format === "mcq") {
    if (!d.choices || d.choices.length !== 4) return "needs four options";
    if (d.choices.filter((c) => c.correct).length !== 1) return "needs exactly one key";
    const texts = d.choices.map((c) => normaliseForHash(c.text));
    if (new Set(texts).size !== 4) return "duplicate option text";
    if (d.choices.some((c) => !c.text.trim())) return "empty option";
    if (d.choices.some((c) => !c.correct && !c.distractorType)) return "distractor without a type";
  } else {
    if (!d.answers || d.answers.length === 0) return "spr without an answer";
    if (!d.answers.some(fitsGridIn)) return "answer does not fit the grid";
    // The grader must accept the generator's own key.
    if (!gradeTypedAnswer(d.answers[0]!, d.answers)) return "grader rejects its own key";
  }
  if (/\b(NaN|undefined|Infinity|null)\b/.test(`${d.stem} ${d.stimulus ?? ""} ${d.explanation}`)) {
    return "rendering leaked a non-value";
  }
  return null;
}

export interface RunOptions {
  /** Items to keep per generator. */
  count: number;
  seed?: number;
  /** Draws to try before giving up, as a multiple of count. */
  maxDrawsFactor?: number;
}

/**
 * Generate, gate and label items from one generator. Deterministic for a
 * given seed, so ids are stable across runs and reseeding updates in place.
 */
export function runGenerator(
  gen: AnyGenerator,
  options: RunOptions,
  seenHashes: Set<string>,
): { questions: GeneratedQuestion[]; report: GateReport } {
  const r = makeRng(hashString(`${gen.id}:v${gen.version}:${options.seed ?? 1}`));
  const report: GateReport = {
    generator: gen.id,
    skillId: gen.skillId,
    accepted: 0,
    rejected: {},
    byDifficulty: {},
  };
  const reject = (why: string) => {
    report.rejected[why] = (report.rejected[why] ?? 0) + 1;
  };
  const keys = new Set<string>();
  const questions: GeneratedQuestion[] = [];
  const maxDraws = options.count * (options.maxDrawsFactor ?? 25);

  for (let draw = 0; draw < maxDraws && questions.length < options.count; draw += 1) {
    const params = gen.sample(r);
    if (params === null) {
      reject("degenerate parameters");
      continue;
    }
    const key = gen.key(params);
    if (keys.has(key)) {
      reject("repeat parameters");
      continue;
    }

    let draft: Draft;
    try {
      draft = gen.build(params, r);
    } catch (e) {
      reject(`build threw: ${(e as Error).message}`);
      continue;
    }

    const shared = sharedGates(draft);
    if (shared) {
      reject(shared);
      continue;
    }
    let verdict: string | null;
    try {
      verdict = gen.verify(params, draft);
    } catch (e) {
      verdict = `verify threw: ${(e as Error).message}`;
    }
    if (verdict) {
      reject(`verification: ${verdict}`);
      continue;
    }
    const hash = contentHash(draft);
    if (seenHashes.has(hash)) {
      reject("duplicate content");
      continue;
    }

    keys.add(key);
    seenHashes.add(hash);
    report.accepted += 1;
    report.byDifficulty[draft.difficulty] = (report.byDifficulty[draft.difficulty] ?? 0) + 1;

    const choices = draft.choices ? r.shuffle([...draft.choices]) : undefined;
    questions.push({
      id: `gen-${gen.id}-v${gen.version}-${questions.length + 1}`,
      skillId: gen.skillId,
      format: draft.format,
      stem: draft.stem,
      stimulus: draft.stimulus,
      stimulusTitle: draft.stimulusTitle,
      choices: choices?.map((c, i) => ({
        label: LABELS[i]!,
        text: c.text,
        isCorrect: c.correct,
        distractorType: c.correct ? undefined : c.distractorType,
        rationale: c.rationale,
      })),
      acceptedAnswers: draft.answers,
      difficulty: draft.difficulty,
      explanation: draft.explanation,
      ...gen.meta,
      generatorId: gen.id,
      generatorVersion: String(gen.version),
      contentHash: hash,
    });
  }

  return { questions, report };
}

/** Helper for verify(): exactly one option passes the check, and it is the key. */
export function exactlyKeyPasses(
  d: Draft,
  passes: (choice: DraftChoice) => boolean,
): string | null {
  const passing = (d.choices ?? []).filter(passes);
  if (passing.length === 0) return "no option satisfies the problem";
  if (passing.length > 1) return `${passing.length} options satisfy the problem`;
  if (!passing[0]!.correct) return "the option that satisfies the problem is not the key";
  return null;
}
