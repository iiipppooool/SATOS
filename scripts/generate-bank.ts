/**
 * Build the generated question bank and print the gate report.
 *
 *   npx tsx scripts/generate-bank.ts            report only
 *   npx tsx scripts/generate-bank.ts --sample   also write a review sample
 *
 * The sample (scripts/out/review-sample.csv) holds a few random items per
 * generator for a human reviewer: the second half of the QA loop.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { buildGeneratedBank } from "../src/lib/generators";
import { validateSeedQuestions } from "../src/lib/content/questions";

const started = Date.now();
const { questions, reports, byDomain } = buildGeneratedBank();

const errors = validateSeedQuestions(questions);
console.log(`Generated ${questions.length} questions in ${((Date.now() - started) / 1000).toFixed(1)}s`);
console.log(`Schema errors: ${errors.length}`);
for (const e of errors.slice(0, 10)) console.log("  ", e);

console.log("\nBy domain (target = per-test need × 80 tests × 1.25):");
for (const [domain, { target, produced }] of Object.entries(byDomain)) {
  console.log(`  ${domain.padEnd(36)} ${String(produced).padStart(5)} / ${target}${produced < target ? "  SHORT" : ""}`);
}

console.log("\nBy generator:");
for (const r of reports) {
  const rejected = Object.values(r.rejected).reduce((a, b) => a + b, 0);
  const verifyFails = Object.entries(r.rejected)
    .filter(([k]) => k.startsWith("verification"))
    .reduce((a, [, v]) => a + v, 0);
  console.log(
    `  ${r.generator.padEnd(30)} kept ${String(r.accepted).padStart(4)}  rejected ${String(rejected).padStart(5)} (verification ${verifyFails})  difficulty ${JSON.stringify(r.byDifficulty)}`,
  );
}

if (process.argv.includes("--sample")) {
  mkdirSync("scripts/out", { recursive: true });
  const byGen = new Map<string, typeof questions>();
  for (const q of questions) byGen.set(q.generatorId, [...(byGen.get(q.generatorId) ?? []), q]);
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = ["generator,id,difficulty,stimulus,stem,options,answer,explanation,reviewer_verdict,reviewer_note"];
  for (const [gen, qs] of byGen) {
    for (const q of qs.filter((_, i) => i % Math.max(1, Math.floor(qs.length / 5)) === 0).slice(0, 5)) {
      const opts = q.choices?.map((c) => `${c.label}) ${c.text}`).join(" | ") ?? "";
      const ans = q.choices?.find((c) => c.isCorrect)?.label ?? q.acceptedAnswers?.join(" or ") ?? "";
      rows.push([gen, q.id, String(q.difficulty), esc(q.stimulus ?? ""), esc(q.stem), esc(opts), esc(ans), esc(q.explanation), "", ""].join(","));
    }
  }
  writeFileSync("scripts/out/review-sample.csv", rows.join("\n"));
  console.log(`\nWrote ${rows.length - 1} items to scripts/out/review-sample.csv for human review.`);
}

if (errors.length > 0) process.exit(1);
