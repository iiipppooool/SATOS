import "server-only";
import { prisma } from "./db";
import { practiceTestCount } from "./domain/forms";
import { VOCABULARY } from "./content/vocabulary";

export interface Catalog {
  questions: number;
  rwQuestions: number;
  mathQuestions: number;
  practiceTests: number;
  vocabularyWords: number;
}

/** Live counts. Every number the marketing pages show comes from here. */
export async function getCatalog(): Promise<Catalog> {
  const rows = await prisma.question.groupBy({
    by: ["section"],
    where: { active: true },
    _count: { _all: true },
  });
  const rw = rows.find((r) => r.section === "reading_writing")?._count._all ?? 0;
  const math = rows.find((r) => r.section === "math")?._count._all ?? 0;
  return {
    questions: rw + math,
    rwQuestions: rw,
    mathQuestions: math,
    practiceTests: practiceTestCount(rw, math),
    vocabularyWords: VOCABULARY.length,
  };
}
