/** Quick author-side check for session-written items: short explanations and duplicate ids. */
import { ALL_SEED_QUESTIONS, validateSeedQuestions } from "../src/lib/content/questions";
const errors = validateSeedQuestions();
const short = ALL_SEED_QUESTIONS.filter((q) => q.explanation.trim().length < 80).map((q) => `${q.id}: ${q.explanation}`);
console.log(`items ${ALL_SEED_QUESTIONS.length}, schema errors ${errors.length}`);
for (const e of errors.slice(0, 10)) console.log("  ", e);
for (const s of short) console.log("  short:", s);
if (errors.length || short.length) process.exit(1);
