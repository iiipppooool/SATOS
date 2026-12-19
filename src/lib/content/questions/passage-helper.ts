import type { SeedQuestion } from "../types";

/**
 * Compact authoring for passage questions written in working sessions.
 *
 * Skill-level teaching metadata (pattern, cues, method, traps) is shared per
 * skill, so each item carries only its own content: passage, options, key,
 * the reason each wrong option is wrong, and the explanation.
 */

type Skill =
  | "central-ideas-and-details"
  | "command-of-evidence-textual"
  | "command-of-evidence-quantitative"
  | "inferences"
  | "words-in-context"
  | "text-structure-and-purpose"
  | "cross-text-connections"
  | "rhetorical-synthesis"
  | "transitions";

const DEFAULTS: Record<Skill, Omit<SeedQuestion, "id" | "skillId" | "stem" | "difficulty" | "explanation" | "choices" | "format" | "stimulus" | "stimulusTitle">> & Record<Skill, { stem: string }> = {
  "central-ideas-and-details": {
    stem: "Which choice best states the main idea of the text?",
    patternName: "Main idea",
    concept: "The main idea covers the whole passage, not one detail, and goes no further than the text.",
    recognitionCues: ["Asks for the main idea or what the text mostly does", "Or asks what the text says about a specific detail"],
    fastestMethod: "Say the point of the passage in one sentence before reading the options, then match.",
    commonTraps: ["A true detail that is too narrow", "A claim broader than the text supports"],
    expectedSeconds: 70,
  },
  "command-of-evidence-textual": {
    stem: "Which finding, if true, would most directly support the claim?",
    patternName: "Evidence for a claim",
    concept: "The right evidence matches the specific claim, including its scope and direction.",
    recognitionCues: ["A stated claim or hypothesis", "Options are findings or quotations"],
    fastestMethod: "Restate the exact claim, then pick the option that would make it more likely and nothing else.",
    commonTraps: ["Evidence on the right topic but for a different claim", "Evidence that would weaken the claim"],
    expectedSeconds: 80,
  },
  "command-of-evidence-quantitative": {
    stem: "Which choice most effectively uses data from the table to complete the statement?",
    patternName: "Use data to complete a claim",
    concept: "The option must be true according to the table and must match what the sentence is claiming.",
    recognitionCues: ["A table or graph", "A sentence ending in a blank about the data"],
    fastestMethod: "Read the sentence's claim first, then check each option against the table; reject anything true but off-claim.",
    commonTraps: ["An accurate number that does not support the point being made", "Misreading a row or column"],
    expectedSeconds: 85,
  },
  inferences: {
    stem: "Which choice most logically completes the text?",
    patternName: "Logical completion",
    concept: "The blank must follow from the passage's own reasoning, without outside assumptions.",
    recognitionCues: ["The passage ends with a blank", "Words like therefore, suggest or imply before the blank"],
    fastestMethod: "Predict the ending from the last two sentences before looking at the options.",
    commonTraps: ["An option that is plausible in the real world but not implied by the text", "An overstated conclusion"],
    expectedSeconds: 80,
  },
  "words-in-context": {
    stem: "Which choice completes the text with the most logical and precise word or phrase?",
    patternName: "Word in context",
    concept: "Context fixes the meaning the blank needs; pick the word with exactly that meaning.",
    recognitionCues: ["A short text with one blank", "Options are single words or short phrases"],
    fastestMethod: "Fill the blank with your own word from the clues, then pick the closest option.",
    commonTraps: ["A word that fits the topic but not the logic", "A word with the right tone but the wrong meaning"],
    expectedSeconds: 45,
  },
  "text-structure-and-purpose": {
    stem: "Which choice best states the main purpose of the text?",
    patternName: "Purpose and structure",
    concept: "Purpose is what the author is doing (arguing, explaining, contrasting), not just the topic.",
    recognitionCues: ["Asks for the purpose of the text or the function of a sentence", "Options begin with verbs such as to describe, to argue, to explain"],
    fastestMethod: "Name the verb: is the author explaining, challenging, describing or comparing?",
    commonTraps: ["Choosing the topic instead of the purpose", "A purpose that fits only part of the text"],
    expectedSeconds: 70,
  },
  "cross-text-connections": {
    stem: "Based on the texts, how would the author of Text 2 most likely respond to the claim in Text 1?",
    patternName: "Two texts in dialogue",
    concept: "Find the specific claim in Text 1, then the part of Text 2 that bears on it.",
    recognitionCues: ["Text 1 and Text 2 on the same topic", "Asks how one author would respond to the other"],
    fastestMethod: "Summarize each text's position in a few words, then decide agree, disagree or qualify.",
    commonTraps: ["Choosing a response to a point Text 1 never made", "Missing that Text 2 only partly disagrees"],
    expectedSeconds: 90,
  },
  transitions: {
    stem: "Which choice completes the text with the most logical transition?",
    patternName: "Logical transition",
    concept: "Name the relationship between the two sentences first, then choose the word that signals it.",
    recognitionCues: ["The blank begins a sentence", "Options are transition words or phrases"],
    fastestMethod: "Read the sentences around the blank without the transition and say the relationship in your own words.",
    commonTraps: ["A transition that sounds formal but signals the wrong relationship", "Choosing a contrast word when the idea continues"],
    expectedSeconds: 45,
  },
  "rhetorical-synthesis": {
    stem: "Which choice most effectively uses relevant information from the notes to accomplish this goal?",
    patternName: "Use notes to meet a goal",
    concept: "Every option uses true notes; only one does what the stated goal asks.",
    recognitionCues: ["Bulleted notes", "A stated goal: emphasize, introduce, compare, explain"],
    fastestMethod: "Read the goal first; ignore the notes until you know what the sentence must do.",
    commonTraps: ["An accurate sentence that serves a different goal", "A sentence that uses every note but ignores the goal"],
    expectedSeconds: 60,
  },
};

const LABELS = ["A", "B", "C", "D"] as const;

export interface PassageInput {
  id: string;
  skill: Skill;
  d: 1 | 2 | 3 | 4 | 5;
  text: string;
  stem?: string;
  title?: string;
  options: [string, string, string, string];
  key: 0 | 1 | 2 | 3;
  /** For the three wrong options, in order: [distractorType, why it is wrong]. */
  wrong: [[string, string], [string, string], [string, string]];
  why: string;
}

export function passage(p: PassageInput): SeedQuestion {
  const base = DEFAULTS[p.skill];
  let w = 0;
  return {
    id: p.id,
    skillId: p.skill,
    format: "mcq",
    stimulusTitle: p.title,
    stimulus: p.text,
    stem: p.stem ?? base.stem,
    difficulty: p.d,
    explanation: p.why,
    choices: p.options.map((text, i) => {
      if (i === p.key) return { label: LABELS[i]!, text, isCorrect: true, rationale: p.why };
      const [type, rationale] = p.wrong[w++]!;
      return { label: LABELS[i]!, text, distractorType: type, rationale };
    }),
    patternName: base.patternName,
    concept: base.concept,
    recognitionCues: base.recognitionCues,
    fastestMethod: base.fastestMethod,
    commonTraps: base.commonTraps,
    expectedSeconds: base.expectedSeconds,
    provenance: { generatorId: "claude-session", qaStatus: "llm_drafted" },
  };
}
