import { runGenerator, type AnyGenerator } from "../src/lib/generators/core";
import { ALGEBRA_GENERATORS } from "../src/lib/generators/math-algebra";
import { ADVANCED_GENERATORS } from "../src/lib/generators/math-advanced";
import { DATA_GENERATORS } from "../src/lib/generators/math-data";
import { GEOMETRY_GENERATORS } from "../src/lib/generators/math-geometry";

const sets: Record<string, AnyGenerator[]> = {
  algebra: ALGEBRA_GENERATORS,
  advanced: ADVANCED_GENERATORS,
  data: DATA_GENERATORS,
  geometry: GEOMETRY_GENERATORS,
};
const which = process.argv[2] ?? "algebra";
const count = Number(process.argv[3] ?? 150);
const show = process.argv[4] === "show";
const seen = new Set<string>();
for (const gen of sets[which]!) {
  const { questions, report } = runGenerator(gen, { count }, seen);
  console.log(gen.id.padEnd(32), String(report.accepted).padStart(4), JSON.stringify(report.byDifficulty), JSON.stringify(report.rejected));
  if (show) {
    const qn = questions[0];
    if (qn) console.log("   STEM:", qn.stem.replace(/\n/g, " / "), "\n   ", qn.choices?.map((c) => `${c.label}${c.isCorrect ? "*" : ""}) ${c.text}`).join("  ") ?? `ANS ${qn.acceptedAnswers}`, "\n   EXPL:", qn.explanation);
  }
}
