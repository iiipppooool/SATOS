import { runGenerator, type AnyGenerator, type GateReport, type GeneratedQuestion } from "./core";
import { ALGEBRA_GENERATORS } from "./math-algebra";
import { ADVANCED_GENERATORS } from "./math-advanced";
import { DATA_GENERATORS } from "./math-data";
import { GEOMETRY_GENERATORS } from "./math-geometry";
import { RW_GENERATORS } from "./rw";
import { PER_TEST } from "../domain/forms";

/**
 * The generated part of the bank.
 *
 * Counts are sized from the test blueprint, not picked to hit a headline
 * number: each domain needs (questions per test in that domain) × (target
 * number of tests), plus a margin so tests overlap as little as possible.
 * A generator whose parameter space is small produces fewer items than asked
 * (deduplication refuses near-clones), and the report says so.
 */

export const TARGET_TESTS = 80;
const MARGIN = 1.25;

export interface GeneratorGroup {
  domainId: string;
  generators: AnyGenerator[];
}

export const GENERATOR_GROUPS: GeneratorGroup[] = [
  { domainId: "algebra", generators: ALGEBRA_GENERATORS },
  { domainId: "advanced-math", generators: ADVANCED_GENERATORS },
  { domainId: "problem-solving-and-data-analysis", generators: DATA_GENERATORS },
  { domainId: "geometry-and-trigonometry", generators: GEOMETRY_GENERATORS },
  ...RW_GENERATORS,
];

export function targetFor(domainId: string): number {
  return Math.ceil((PER_TEST[domainId] ?? 0) * TARGET_TESTS * MARGIN);
}

export interface BuildResult {
  questions: GeneratedQuestion[];
  reports: GateReport[];
  byDomain: Record<string, { target: number; produced: number }>;
}

/**
 * Build every generated question. Deterministic: the same code produces the
 * same ids and content, so reseeding is an update, never a duplicate.
 *
 * Within a domain, a generator that runs short (small parameter space) has
 * its shortfall redistributed to the others, so the domain still reaches its
 * target when the generators as a whole can supply it.
 */
export function buildGeneratedBank(scale = 1): BuildResult {
  // hash -> generator that produced it. A generator re-run with a larger
  // count must not see its own earlier items as duplicates.
  const owner = new Map<string, string>();
  const questions: GeneratedQuestion[] = [];
  const reports: GateReport[] = [];
  const byDomain: BuildResult["byDomain"] = {};

  for (const group of GENERATOR_GROUPS) {
    const target = Math.ceil(targetFor(group.domainId) * scale);
    const domainQs: GeneratedQuestion[] = [];
    let remaining = [...group.generators];
    let need = target;
    const taken = new Map<string, number>();

    // Up to three passes: share the need evenly, then give the shortfall to
    // generators that still had room.
    for (let pass = 0; pass < 3 && need > 0 && remaining.length > 0; pass += 1) {
      const share = Math.ceil(need / remaining.length);
      const stillRoom: AnyGenerator[] = [];
      for (const gen of remaining) {
        const already = taken.get(gen.id) ?? 0;
        const others = new Set([...owner].filter(([, g]) => g !== gen.id).map(([h]) => h));
        const { questions: qs, report } = runGenerator(gen, { count: already + share }, others);
        const fresh = qs.slice(already);
        for (const qn of fresh) owner.set(qn.contentHash, gen.id);
        domainQs.push(...fresh);
        taken.set(gen.id, qs.length);
        if (pass === 0) reports.push(report);
        else {
          const existing = reports.find((r) => r.generator === gen.id)!;
          existing.accepted = qs.length;
          existing.byDifficulty = report.byDifficulty;
        }
        if (qs.length >= already + share) stillRoom.push(gen);
      }
      need = target - domainQs.length;
      remaining = stillRoom;
    }

    questions.push(...domainQs.slice(0, Math.max(target, 0)));
    byDomain[group.domainId] = { target, produced: Math.min(domainQs.length, target) };
  }

  return { questions, reports, byDomain };
}
