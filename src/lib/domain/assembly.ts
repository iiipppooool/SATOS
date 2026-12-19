import { distribute } from "./exam";
import { shuffleWith } from "./forms";

/**
 * Assemble one exam module from the question pool.
 *
 * Three constraints, in priority order:
 *
 *  1. Domain mix. Each domain gets its blueprint share of the module. Without
 *     this, a bank with thousands of generated grammar items would build
 *     "Reading and Writing" modules that are mostly grammar.
 *  2. Difficulty mix within each domain, walking outwards to the nearest
 *     difficulty that still has questions when a band runs dry.
 *  3. Variety. At most one item from any one generator per module where the
 *     pool allows it, so a module never shows two near-identical variants of
 *     the same parameterised question. Relaxed only if the pool forces it.
 *
 * Questions from the form's own slice of the bank are preferred, which keeps
 * overlap between numbered practice tests as low as the bank allows.
 */

export interface PoolItem {
  id: string;
  difficulty: number;
  domainId: string;
  generatorId: string | null;
}

export interface DomainShare {
  domainId: string;
  weight: number;
}

export interface AssembleInput {
  pool: PoolItem[];
  questionCount: number;
  /** Target count per difficulty band 1-5, summing to questionCount. */
  difficultyMix: Record<number, number>;
  domains: DomainShare[];
  random: () => number;
  /** Items for which this returns true are used before any others. */
  preferred?: (id: string) => boolean;
}

export interface AssembleResult {
  ids: string[];
  shortfall: number;
  byDomain: Record<string, number>;
}

/** Real-test order of Reading and Writing domains within a module. */
export const RW_DOMAIN_ORDER = [
  "craft-and-structure",
  "information-and-ideas",
  "standard-english-conventions",
  "expression-of-ideas",
];

export function assembleModule(input: AssembleInput): AssembleResult {
  const { pool, questionCount, difficultyMix, domains, random, preferred } = input;

  const totalWeight = domains.reduce((s, d) => s + d.weight, 0) || 1;
  const quotaByIndex = distributeAny(questionCount, domains.map((d) => d.weight / totalWeight));

  const mixTotal = Object.values(difficultyMix).reduce((a, b) => a + b, 0) || 1;
  const mixWeights: Record<number, number> = {};
  for (const band of [1, 2, 3, 4, 5]) mixWeights[band] = (difficultyMix[band] ?? 0) / mixTotal;

  const used = new Set<string>();
  const generatorUse = new Map<string, number>();
  const chosen: PoolItem[] = [];
  const byDomain: Record<string, number> = {};

  /** Shuffle, then put preferred items last so pop() takes them first. */
  const arrange = (items: PoolItem[]) => {
    const copy = [...items];
    shuffleWith(copy, random);
    if (!preferred) return copy;
    return [...copy.filter((i) => !preferred(i.id)), ...copy.filter((i) => preferred(i.id))];
  };

  const takeFrom = (candidates: PoolItem[], band: number, allowRepeat: boolean): PoolItem | null => {
    for (let distance = 0; distance <= 4; distance += 1) {
      for (const b of distance === 0 ? [band] : [band - distance, band + distance]) {
        for (let i = candidates.length - 1; i >= 0; i -= 1) {
          const item = candidates[i]!;
          if (item.difficulty !== b || used.has(item.id)) continue;
          const gen = item.generatorId;
          if (gen && !allowRepeat && (generatorUse.get(gen) ?? 0) >= 1) continue;
          return item;
        }
      }
    }
    return null;
  };

  const pick = (item: PoolItem) => {
    used.add(item.id);
    chosen.push(item);
    byDomain[item.domainId] = (byDomain[item.domainId] ?? 0) + 1;
    if (item.generatorId) generatorUse.set(item.generatorId, (generatorUse.get(item.generatorId) ?? 0) + 1);
  };

  domains.forEach((domain, index) => {
    const quota = quotaByIndex[index] ?? 0;
    if (quota === 0) return;
    const candidates = arrange(pool.filter((p) => p.domainId === domain.domainId));
    const bandTargets = distribute(quota, mixWeights);
    for (const allowRepeat of [false, true]) {
      for (const band of [1, 2, 3, 4, 5]) {
        let wanted = (bandTargets[band] ?? 0) - chosen.filter((c) => c.domainId === domain.domainId && c.difficulty === band).length;
        while (wanted > 0 && (byDomain[domain.domainId] ?? 0) < quota) {
          const item = takeFrom(candidates, band, allowRepeat);
          if (!item) break;
          pick(item);
          wanted -= 1;
        }
      }
      // Fill any remaining quota for this domain at the nearest difficulty.
      while ((byDomain[domain.domainId] ?? 0) < quota) {
        const item = takeFrom(candidates, 3, allowRepeat);
        if (!item) break;
        pick(item);
      }
      if ((byDomain[domain.domainId] ?? 0) >= quota) break;
    }
  });

  // A domain that ran short is backfilled from the others, so a module is
  // never shorter than it has to be.
  if (chosen.length < questionCount) {
    const rest = arrange(pool.filter((p) => !used.has(p.id)));
    for (const allowRepeat of [false, true]) {
      while (chosen.length < questionCount) {
        const item = takeFrom(rest, 3, allowRepeat);
        if (!item) break;
        pick(item);
      }
    }
  }

  // Order: Reading and Writing by domain as on the real test; Maths by
  // difficulty, easier first. Stable within groups.
  const rwRank = (d: string) => {
    const i = RW_DOMAIN_ORDER.indexOf(d);
    return i < 0 ? 99 : i;
  };
  const isRw = domains.some((d) => RW_DOMAIN_ORDER.includes(d.domainId));
  const ordered = [...chosen].sort((a, b) =>
    isRw ? rwRank(a.domainId) - rwRank(b.domainId) || a.difficulty - b.difficulty : a.difficulty - b.difficulty,
  );

  return {
    ids: ordered.map((c) => c.id),
    shortfall: Math.max(0, questionCount - chosen.length),
    byDomain,
  };
}

/** Integer split of total by weights (largest remainder), any length. */
export function distributeAny(total: number, weights: number[]): number[] {
  const raw = weights.map((w) => w * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f);
  for (let k = 0; left > 0; k += 1, left -= 1) out[order[k % order.length]!.i]! += 1;
  return out;
}
