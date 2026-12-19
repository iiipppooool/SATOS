import { EXAM_BLUEPRINT, operationalCount } from "./taxonomy";
import { routeSecondModule, scoreExam, type ExamScore } from "./exam";
import type { ExamSlot, Section } from "./enums";

/**
 * The public score calculator.
 *
 * It runs the same scoring code as the practice tests, so a student who types
 * in their raw marks gets the number our own tests would have given them. The
 * second-module tier is inferred from the first module, the way the real test
 * routes, unless the student says which module they saw.
 */

export interface CalculatorInput {
  rw1: number;
  rw2: number;
  math1: number;
  math2: number;
  /** "auto" infers the tier from module 1; otherwise what the student saw. */
  rwTier?: "auto" | "easy" | "hard";
  mathTier?: "auto" | "easy" | "hard";
}

export interface CalculatorResult extends ExamScore {
  rwTier: "easy" | "hard";
  mathTier: "easy" | "hard";
}

export function moduleSize(slot: ExamSlot): number {
  return EXAM_BLUEPRINT.find((m) => m.slot === slot)?.questionCount ?? 0;
}

function clampInt(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value)));
}

/**
 * Students count every question they got right, including the unscored
 * pretest ones they cannot identify, so scale their count down to the
 * operational questions the scoring works on.
 */
function toOperational(rawOnModules: number, section: Section): number {
  const shown = EXAM_BLUEPRINT.filter((m) => m.section === section).reduce(
    (sum, m) => sum + m.questionCount,
    0,
  );
  return Math.round((rawOnModules * operationalCount(section)) / shown);
}

export function calculateScore(input: CalculatorInput): CalculatorResult {
  const rw1 = clampInt(input.rw1, moduleSize("rw1"));
  const rw2 = clampInt(input.rw2, moduleSize("rw2"));
  const math1 = clampInt(input.math1, moduleSize("math1"));
  const math2 = clampInt(input.math2, moduleSize("math2"));

  const rwTier =
    input.rwTier && input.rwTier !== "auto"
      ? input.rwTier
      : (routeSecondModule(rw1, moduleSize("rw1")) as "easy" | "hard");
  const mathTier =
    input.mathTier && input.mathTier !== "auto"
      ? input.mathTier
      : (routeSecondModule(math1, moduleSize("math1")) as "easy" | "hard");

  const rwOperational = toOperational(rw1 + rw2, "reading_writing");
  const mathOperational = toOperational(math1 + math2, "math");

  const score = scoreExam([
    { slot: "rw1", section: "reading_writing", tier: "routing", rawCorrect: rwOperational, questionCount: 0 },
    { slot: "rw2", section: "reading_writing", tier: rwTier, rawCorrect: 0, questionCount: 0 },
    { slot: "math1", section: "math", tier: "routing", rawCorrect: mathOperational, questionCount: 0 },
    { slot: "math2", section: "math", tier: mathTier, rawCorrect: 0, questionCount: 0 },
  ]);

  return { ...score, rwTier, mathTier };
}
