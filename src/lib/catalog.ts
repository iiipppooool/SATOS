import "server-only";
import { prisma } from "./db";
import { practiceTestCount } from "./domain/forms";
import { VOCABULARY } from "./content/vocabulary";
import { skillById } from "./domain/taxonomy";

export interface Catalog {
  questions: number;
  rwQuestions: number;
  mathQuestions: number;
  byDomain: Record<string, number>;
  practiceTests: number;
  vocabularyWords: number;
}

/** Live counts. Every number the marketing pages show comes from here. */
export async function getCatalog(): Promise<Catalog> {
  const rows = await prisma.question.groupBy({
    by: ["skillId", "section"],
    where: { active: true },
    _count: { _all: true },
  });
  const byDomain: Record<string, number> = {};
  let rw = 0;
  let math = 0;
  for (const row of rows) {
    const domain = skillById(row.skillId)?.domainId;
    if (domain) byDomain[domain] = (byDomain[domain] ?? 0) + row._count._all;
    if (row.section === "math") math += row._count._all;
    else rw += row._count._all;
  }
  return {
    questions: rw + math,
    rwQuestions: rw,
    mathQuestions: math,
    byDomain,
    practiceTests: practiceTestCount(byDomain),
    vocabularyWords: VOCABULARY.length,
  };
}
