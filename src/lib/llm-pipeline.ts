import { z } from "zod";
import { DISTRACTOR_TYPE_LABEL } from "./domain/enums";
import { normaliseForHash } from "./generators/core";

/**
 * LLM pipeline for passage-based Reading and Writing questions.
 *
 * Passage questions cannot be produced by rules the way Math and grammar
 * items can, so they are drafted by a model under tight constraints and then
 * pass three gates before a human sees them:
 *
 *   1. Local gates: schema, word counts, exactly one key, distinct options,
 *      a typed reason for every distractor, and near-duplicate detection.
 *   2. A blind audit by a second, different model that sees the question
 *      without the key or explanation, answers it, and says whether any
 *      other option is defensible. Disagreement or ambiguity rejects.
 *   3. The import file goes through /admin/import, where an admin samples
 *      items before importing, and students can report anything that slips.
 *
 * This file holds the pure parts so they can be tested without the API.
 */

export const PROMPT_VERSION = "rw-llm-v1";
export const GENERATOR_MODEL = "claude-opus-5-5";
/** A different model audits, so a blind spot of the writer is less likely shared. */
export const AUDITOR_MODEL = "claude-sonnet-5-5";

export interface SkillSpec {
  skillId: string;
  domainId: string;
  label: string;
  /** What the item must look like, written as instructions to the writer. */
  format: string;
  /** Word count range for the passage (each text, for paired passages). */
  words: [number, number];
  /** Text that must appear in the stimulus, e.g. the blank. */
  requires?: RegExp;
  stems: string[];
}

export const SKILL_SPECS: SkillSpec[] = [
  {
    skillId: "central-ideas-and-details",
    domainId: "information-and-ideas",
    label: "Central Ideas and Details",
    format: "A short informational or literary passage. The question asks for the main idea of the text, or for a detail the text states.",
    words: [50, 150],
    stems: [
      "Which choice best states the main idea of the text?",
      "According to the text, what is true about [a named element of the passage]?",
    ],
  },
  {
    skillId: "command-of-evidence-textual",
    domainId: "information-and-ideas",
    label: "Command of Evidence (Textual)",
    format: "A passage that states a researcher's or critic's claim. The options are four findings or quotations; exactly one would most directly support (or weaken, if the stem says so) that claim.",
    words: [50, 130],
    stems: [
      "Which finding, if true, would most directly support the researcher's claim?",
      "Which quotation from the work most effectively illustrates the claim?",
    ],
  },
  {
    skillId: "command-of-evidence-quantitative",
    domainId: "information-and-ideas",
    label: "Command of Evidence (Quantitative)",
    format: "A short passage plus a small table (2 to 5 rows, 2 to 4 columns) printed in the stimulus as aligned plain text after the passage. Data must be attributed to an unnamed or clearly fictional researcher, never to a real organization, and must not be presented as real statistics. The passage ends with an incomplete statement; exactly one option uses the table's data correctly to complete it.",
    words: [40, 120],
    requires: /\n.+\s{2,}.+\n/,
    stems: ["Which choice most effectively uses data from the table to complete the statement?"],
  },
  {
    skillId: "inferences",
    domainId: "information-and-ideas",
    label: "Inferences",
    format: "A passage that ends with a blank written as ______. Exactly one option most logically completes the text, following from what the passage says without adding outside assumptions.",
    words: [50, 140],
    requires: /______/,
    stems: ["Which choice most logically completes the text?"],
  },
  {
    skillId: "words-in-context",
    domainId: "craft-and-structure",
    label: "Words in Context",
    format: "A passage of one to three sentences with a single blank written as ______. Options are single words or short phrases. Exactly one is the most logical and precise fit in context; the others must be clearly worse in meaning, not merely less common.",
    words: [25, 80],
    requires: /______/,
    stems: ["Which choice completes the text with the most logical and precise word or phrase?"],
  },
  {
    skillId: "text-structure-and-purpose",
    domainId: "craft-and-structure",
    label: "Text Structure and Purpose",
    format: "A passage. The question asks for the main purpose of the text, its overall structure, or the function of a sentence identified by position (for example, \"the second sentence\").",
    words: [50, 150],
    stems: [
      "Which choice best states the main purpose of the text?",
      "Which choice best describes the function of the [ordinal] sentence in the overall structure of the text?",
    ],
  },
  {
    skillId: "cross-text-connections",
    domainId: "craft-and-structure",
    label: "Cross-Text Connections",
    format: "Two short texts on the same topic, labelled \"Text 1\" and \"Text 2\" on their own lines, taking different positions. The question asks how the author of Text 2 would most likely respond to a specific claim in Text 1.",
    words: [30, 100],
    requires: /Text 1[\s\S]*Text 2/,
    stems: ["Based on the texts, how would the author of Text 2 most likely respond to [the specific claim] in Text 1?"],
  },
  {
    skillId: "transitions",
    domainId: "expression-of-ideas",
    label: "Transitions",
    format: "A passage of two to four sentences in which a blank written as ______ begins a sentence. Options are four transition words or phrases, each signalling a different logical relationship; exactly one matches how that sentence relates to the one before it.",
    words: [30, 90],
    requires: /______/,
    stems: ["Which choice completes the text with the most logical transition?"],
  },
  {
    skillId: "boundaries",
    domainId: "standard-english-conventions",
    label: "Boundaries (sentence punctuation)",
    format: "A passage of one to three sentences containing a blank written as ______. Options are the same words with different punctuation (commas, semicolons, colons, dashes, periods, or none). Exactly one follows the conventions of Standard English for joining or separating clauses and phrases; the others each break a specific, nameable rule.",
    words: [25, 80],
    requires: /______/,
    stems: ["Which choice completes the text so that it conforms to the conventions of Standard English?"],
  },
  {
    skillId: "form-structure-and-sense",
    domainId: "standard-english-conventions",
    label: "Form, Structure, and Sense",
    format: "A passage of one to three sentences containing a blank written as ______. Options are forms of one word or phrase (verb tense or agreement, pronoun, possessive, plural, or modifier placement). Exactly one is grammatical in context; the others each break a specific, nameable rule.",
    words: [25, 80],
    requires: /______/,
    stems: ["Which choice completes the text so that it conforms to the conventions of Standard English?"],
  },
  {
    skillId: "rhetorical-synthesis",
    domainId: "expression-of-ideas",
    label: "Rhetorical Synthesis",
    format: "The stimulus begins \"While researching a topic, a student has taken the following notes:\" followed by 4 to 6 bullet-point notes (each starting with \"• \"). The stem states a specific goal (for example, to emphasize a similarity, to introduce a work to an unfamiliar audience). Every option is a sentence drawn only from the notes; exactly one accomplishes the stated goal.",
    words: [50, 140],
    requires: /•/,
    stems: ["The student wants to [goal]. Which choice most effectively uses relevant information from the notes to accomplish this goal?"],
  },
];

/** Subject areas, rotated across requests so passages do not cluster. */
export const TOPICS = [
  "marine biology", "astronomy", "plant ecology", "animal behavior", "geology", "climate science",
  "materials science", "neuroscience", "public health", "genetics", "archaeology", "linguistics",
  "economics of small businesses", "urban planning", "transportation history", "the history of printing",
  "architecture", "photography", "dance", "classical music", "jazz", "film history", "folk traditions",
  "the history of mathematics", "computer science history", "agriculture", "food science", "psychology of learning",
  "sports science", "oceanography", "volcanology", "ornithology", "entomology", "paleontology", "textile arts",
  "ceramics", "poetry", "the novel as a form", "theater", "journalism", "labor history", "the history of medicine",
  "water management", "forestry", "renewable energy", "robotics", "cartography", "museum curation",
];

export const DIFFICULTY_LABEL: Record<number, string> = {
  2: "easy: direct wording, the key is clearly signalled in the passage",
  3: "medium: requires careful reading; distractors are plausible on a quick read",
  4: "hard: dense or abstract passage; distractors are close and each is wrong for a specific, explainable reason",
};

/* ------------------------------------------------------------ schemas */

const DISTRACTOR_TYPES = Object.keys(DISTRACTOR_TYPE_LABEL) as [string, ...string[]];

export const DraftSchema = z.object({
  stimulusTitle: z.string().nullable(),
  stimulus: z.string(),
  stem: z.string(),
  choices: z
    .array(
      z.object({
        text: z.string(),
        isCorrect: z.boolean(),
        distractorType: z.enum(DISTRACTOR_TYPES).nullable(),
        rationale: z.string(),
      }),
    )
    .length(4),
  explanation: z.string(),
  difficulty: z.number().int().min(1).max(5),
  patternName: z.string(),
  concept: z.string(),
  recognitionCues: z.array(z.string()).min(1).max(4),
  fastestMethod: z.string(),
  commonTraps: z.array(z.string()).min(1).max(4),
  selfCheck: z.object({
    keyIsTheOnlyDefensibleAnswer: z.boolean(),
    factsAreWellEstablishedOrFictional: z.boolean(),
    originalNotAdaptedFromAPublishedTest: z.boolean(),
  }),
});
export type Draft = z.infer<typeof DraftSchema>;

export const AuditSchema = z.object({
  answer: z.enum(["A", "B", "C", "D"]),
  otherDefensible: z.array(z.enum(["A", "B", "C", "D"])),
  confidence: z.enum(["high", "medium", "low"]),
  problems: z.array(z.string()),
});
export type Audit = z.infer<typeof AuditSchema>;

/* ------------------------------------------------------------ prompts */

export const GENERATOR_SYSTEM = `You write original practice questions for the Digital SAT Reading and Writing section.

Rules that are never relaxed:
- Write new material. Do not reproduce, adapt or paraphrase any published SAT, PSAT or College Board question or passage, or any other test-prep company's material.
- Facts about the real world must be well established and stated cautiously. Otherwise use fictional people, places, studies and data, and do not attribute invented findings to real people or real organizations.
- Exactly one option is correct, and it must be defensible from the passage alone. Every wrong option must be wrong for a specific reason you can state, not merely weaker.
- No option may be correct under a different but reasonable reading of the passage or stem. If you cannot make the key unambiguous, change the passage.
- Content must be appropriate for high-school students and free of stereotypes.
- Keep the style of the Digital SAT: concise, neutral, academic.
- In selfCheck, answer honestly. Answering false is better than shipping a flawed item.`;

export function generatorPrompt(spec: SkillSpec, topic: string, difficulty: number, variant: number): string {
  const stem = spec.stems[variant % spec.stems.length]!;
  return `Write one ${spec.label} question.

Format: ${spec.format}
Passage length: ${spec.words[0]} to ${spec.words[1]} words${spec.skillId === "cross-text-connections" ? " for each text" : ""}.
Subject area: ${topic}.
Difficulty: ${DIFFICULTY_LABEL[difficulty] ?? DIFFICULTY_LABEL[3]}. Set the difficulty field to ${difficulty}.
Model the question stem on: "${stem}" (fill in any bracketed part to fit your passage).

Put the passage (and table or second text, if any) in stimulus, and the question in stem. Give exactly four choices with no letter labels; mark one isCorrect. For each wrong choice give a distractorType from the allowed list and a one-sentence rationale. The explanation says why the key is right in two to four sentences.`;
}

export const AUDITOR_SYSTEM = `You are checking a practice question for the Digital SAT Reading and Writing section. You have not seen the answer key.

Answer the question yourself from the text alone. Then report:
- answer: the single best option.
- otherDefensible: every other option a careful, well-prepared student could defend as correct. Be strict: list an option if a reasonable reading supports it.
- confidence: how sure you are that your answer is the only correct one.
- problems: anything wrong with the item: factual errors, ambiguity, a stem that does not match the passage, content unsuitable for high-school students, or signs that it copies a published test question. Empty if none.`;

export function auditorPrompt(stimulus: string, stem: string, options: string[]): string {
  const labelled = options.map((o, i) => `${"ABCD"[i]}) ${o}`).join("\n");
  return `${stimulus}\n\n${stem}\n\n${labelled}`;
}

/* --------------------------------------------------------------- gates */

export function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).length;
}

/** Passage word counts, per text for paired passages, excluding tables and notes headers. */
export function passageWordCounts(spec: SkillSpec, stimulus: string): number[] {
  if (spec.skillId === "cross-text-connections") {
    return stimulus
      .split(/Text [12]\s*\n?/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map(wordCount);
  }
  // Drop table rows (aligned columns) before counting.
  const prose = stimulus
    .split("\n")
    .filter((line) => !/\S\s{2,}\S/.test(line))
    .join(" ");
  return [wordCount(prose)];
}

export function localGates(spec: SkillSpec, d: Draft): string | null {
  if (!d.selfCheck.keyIsTheOnlyDefensibleAnswer) return "writer flagged ambiguity";
  if (!d.selfCheck.factsAreWellEstablishedOrFictional) return "writer flagged facts";
  if (!d.selfCheck.originalNotAdaptedFromAPublishedTest) return "writer flagged originality";
  if (d.choices.filter((c) => c.isCorrect).length !== 1) return "not exactly one key";
  if (d.choices.some((c) => !c.isCorrect && !c.distractorType)) return "distractor without a type";
  const texts = d.choices.map((c) => normaliseForHash(c.text));
  if (new Set(texts).size !== 4) return "duplicate options";
  if (d.choices.some((c) => !c.text.trim() || /^[A-D][).]\s/.test(c.text))) return "empty or labelled option";
  if (spec.requires && !spec.requires.test(d.stimulus)) return "missing required stimulus element";
  if (/\[[^\]]+\]/.test(d.stem)) return "unfilled placeholder in stem";
  const counts = passageWordCounts(spec, d.stimulus);
  const [lo, hi] = spec.words;
  // A little slack: the writer counts differently from this function.
  if (counts.some((n) => n < lo * 0.8 || n > hi * 1.15)) return `passage length ${counts.join("/")} words`;
  if (d.difficulty < 1 || d.difficulty > 5) return "difficulty out of range";
  return null;
}

/** 5-word shingles, for near-duplicate detection between passages. */
export function shingles(text: string, n = 5): Set<string> {
  const words = normaliseForHash(text).split(" ").filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i + n <= words.length; i += 1) out.add(words.slice(i, i + n).join(" "));
  return out;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter += 1;
  return inter / (a.size + b.size - inter);
}

/** Passages sharing more than this fraction of 5-word runs are near-clones. */
export const NEAR_DUPLICATE = 0.35;

export function auditVerdict(keyLabel: string, audit: Audit): string | null {
  if (audit.answer !== keyLabel) return "auditor chose a different answer";
  if (audit.otherDefensible.filter((l) => l !== keyLabel).length > 0) return "auditor found another defensible option";
  if (audit.confidence !== "high") return `auditor confidence ${audit.confidence}`;
  if (audit.problems.length > 0) return "auditor reported a problem";
  return null;
}

/* ---------------------------------------------------------------- cost */

/**
 * Per-item token assumptions for the up-front estimate. They are guesses
 * until a first wave runs; the finish step reports measured usage, and the
 * estimate should be redone from those numbers before a large wave.
 */
export const COST_ASSUMPTIONS = {
  generator: { input: 1_000, output: 4_000 },
  auditor: { input: 700, output: 2_000 },
  /** Fraction of drafts expected to survive all gates. */
  survival: 0.6,
};

/** USD per million tokens, standard rates; batches are billed at half. */
export const PRICES: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
};

export function estimateCostUSD(acceptedWanted: number, batch = true): { drafts: number; usd: number } {
  const drafts = Math.ceil(acceptedWanted / COST_ASSUMPTIONS.survival);
  const g = PRICES[GENERATOR_MODEL]!;
  const a = PRICES[AUDITOR_MODEL]!;
  const per =
    (COST_ASSUMPTIONS.generator.input * g.input + COST_ASSUMPTIONS.generator.output * g.output) / 1e6 +
    (COST_ASSUMPTIONS.auditor.input * a.input + COST_ASSUMPTIONS.auditor.output * a.output) / 1e6;
  return { drafts, usd: drafts * per * (batch ? 0.5 : 1) };
}

export function usageCostUSD(model: string, input: number, output: number, batch = true): number {
  const p = PRICES[model];
  if (!p) return 0;
  return ((input * p.input + output * p.output) / 1e6) * (batch ? 0.5 : 1);
}
