import { exactlyKeyPasses, type Generator } from "./core";
import type { GeneratorGroup } from "./index";
import {
  AGREEMENT,
  CLAUSE_PAIRS,
  POSSESSIVES,
  PRONOUNS,
  TENSES,
  type ClausePair,
} from "./rw-corpus";

/**
 * Rule-based Reading and Writing generators.
 *
 * The verifier for each family applies the grammar rule itself to every
 * option, without knowing which option the builder marked correct, and
 * requires exactly one to pass. They are deliberately written from the rule
 * ("two independent clauses may be joined by a semicolon, or by a comma plus
 * a coordinating conjunction") rather than from the builder's templates.
 */

const QUESTION = "Which choice completes the text so that it conforms to the conventions of Standard English?";
const BLANK = "______";

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const lastWord = (s: string) => s.split(" ").pop()!;
const firstWord = (s: string) => s.split(" ")[0]!;
const withoutLast = (s: string) => s.split(" ").slice(0, -1).join(" ");
const withoutFirst = (s: string) => s.split(" ").slice(1).join(" ");

const FANBOYS = ["for", "and", "nor", "but", "or", "yet", "so"];

/**
 * Is "L<sep>F" a standard way to join two independent clauses, where L ends
 * the first clause and F begins the second?
 */
export function joinsClausesCorrectly(option: string, L: string, F: string): boolean {
  if (!option.startsWith(L) || !option.endsWith(F)) return false;
  const sep = option.slice(L.length, option.length - F.length);
  if (sep === "; ") return true; // semicolon alone
  if (/^\. $/.test(sep) && F[0] === F[0]!.toUpperCase()) return true; // full stop + capital
  const m = sep.match(/^, (\w+) $/); // comma + coordinating conjunction
  if (m && FANBOYS.includes(m[1]!)) return true;
  return false;
}

/** "L; however, F" style: a conjunctive adverb needs a semicolon (or full stop) before it and a comma after. */
export function conjunctiveAdverbCorrect(option: string, L: string, adverb: string, F: string): boolean {
  return option === `${L}; ${adverb}, ${F}` || option === `${L}. ${cap(adverb)}, ${F}`;
}

/* boundaries: joining independent clauses -------------------------------- */

export const semicolonJoin: Generator<number> = {
  id: "rw-boundary-clauses",
  version: 1,
  skillId: "boundaries",
  meta: {
    patternName: "Joining two independent clauses",
    concept: "Two complete sentences can be joined by a semicolon, or by a comma plus and, but, or, so, for, nor or yet. A comma alone creates a comma splice.",
    recognitionCues: ["The blank sits between two groups of words that could each stand as a sentence"],
    fastestMethod: "Check whether each side is a complete sentence. If both are, a lone comma and no punctuation are both wrong.",
    commonTraps: ["The comma splice", "Adding a comma after the conjunction"],
    expectedSeconds: 40,
  },
  sample: (r) => r.int(0, CLAUSE_PAIRS.length - 1),
  key: (i) => String(i),
  build(i) {
    const p = CLAUSE_PAIRS[i]!;
    const L = lastWord(p.a);
    const F = firstWord(p.b);
    return {
      format: "mcq",
      stimulus: `${withoutLast(p.a)} ${BLANK} ${withoutFirst(p.b)}.`,
      stem: QUESTION,
      explanation: `"${p.a}" and "${p.b}" are both complete sentences. A semicolon can join two independent clauses; a comma alone cannot, and leaving out punctuation creates a run-on sentence.`,
      difficulty: 3,
      choices: [
        { text: `${L}; ${F}`, correct: true, rationale: "A semicolon correctly joins two independent clauses." },
        { text: `${L}, ${F}`, correct: false, distractorType: "comma_splice", rationale: "A comma alone cannot join two independent clauses." },
        { text: `${L} ${F}`, correct: false, distractorType: "run_on", rationale: "Joining two independent clauses with no punctuation creates a run-on sentence." },
        { text: `${L}; and, ${F}`, correct: false, distractorType: "unnecessary_comma", rationale: "A semicolon already joins the clauses, and no comma belongs after \"and\"." },
      ],
    };
  },
  verify(i, d) {
    const p = CLAUSE_PAIRS[i]!;
    return exactlyKeyPasses(d, (c) => joinsClausesCorrectly(c.text, lastWord(p.a), firstWord(p.b)));
  },
};

const ADVERBS: Record<ClausePair["rel"], string[]> = {
  contrast: ["however", "nevertheless"],
  result: ["therefore", "consequently", "as a result"],
  example: ["for example", "for instance"],
};

export const conjunctiveAdverb: Generator<{ i: number; k: number }> = {
  id: "rw-boundary-adverb",
  version: 1,
  skillId: "boundaries",
  meta: {
    patternName: "Punctuation around a conjunctive adverb",
    concept: "Words like however and therefore are not conjunctions. Between two independent clauses they need a semicolon before them and a comma after.",
    recognitionCues: ["however, therefore, for example in the middle of a sentence"],
    fastestMethod: "Ignore the adverb: if a full sentence sits on each side, you need a semicolon before it.",
    commonTraps: ["Commas on both sides, which is a comma splice"],
    expectedSeconds: 45,
  },
  sample(r) {
    const i = r.int(0, CLAUSE_PAIRS.length - 1);
    return { i, k: r.int(0, ADVERBS[CLAUSE_PAIRS[i]!.rel].length - 1) };
  },
  // One item per sentence pair: other adverbs on the same sentences are near-clones.
  key: (p) => String(p.i),
  build({ i, k }) {
    const p = CLAUSE_PAIRS[i]!;
    const adv = ADVERBS[p.rel][k]!;
    const L = lastWord(p.a);
    const F = firstWord(p.b);
    return {
      format: "mcq",
      stimulus: `${withoutLast(p.a)} ${BLANK} ${withoutFirst(p.b)}.`,
      stem: QUESTION,
      explanation: `Both sides are independent clauses, and "${adv}" is not a conjunction, so a semicolon goes before it and a comma after it.`,
      difficulty: 4,
      choices: [
        { text: `${L}; ${adv}, ${F}`, correct: true, rationale: "Semicolon before the adverb, comma after." },
        { text: `${L}, ${adv}, ${F}`, correct: false, distractorType: "comma_splice", rationale: "Commas on both sides leave two independent clauses joined only by a comma." },
        { text: `${L}; ${adv} ${F}`, correct: false, distractorType: "run_on", rationale: "The introductory adverb needs a comma after it." },
        { text: `${L} ${adv}, ${F}`, correct: false, distractorType: "run_on", rationale: "Nothing separates the first independent clause from the second." },
      ],
    };
  },
  verify({ i, k }, d) {
    const p = CLAUSE_PAIRS[i]!;
    const adv = ADVERBS[p.rel][k]!;
    return exactlyKeyPasses(d, (c) => conjunctiveAdverbCorrect(c.text, lastWord(p.a), adv, firstWord(p.b)));
  },
};

/* transitions (expression of ideas) -------------------------------------- */

const TRANSITION_WORDS: Record<string, string[]> = {
  contrast: ["However", "Nevertheless", "Still", "In contrast"],
  result: ["Therefore", "As a result", "Consequently", "Thus"],
  example: ["For example", "For instance"],
  addition: ["Moreover", "Furthermore", "In addition"],
  similarity: ["Similarly", "Likewise"],
  sequence: ["Meanwhile", "Afterward", "Later"],
};

/** Which relationship a transition expresses. Independent of the builder. */
export function transitionFamily(word: string): string | null {
  for (const [family, words] of Object.entries(TRANSITION_WORDS)) if (words.includes(word)) return family;
  return null;
}

/**
 * Distractor families chosen so that none can plausibly fit. Against an
 * example key, result and addition words are never offered: when a specific
 * case follows a general claim, "as a result" or "moreover" can often be
 * argued for, and an item with two defensible answers is a broken item.
 */
const DISTRACTOR_FAMILIES: Record<ClausePair["rel"], string[]> = {
  contrast: ["result", "example", "addition"],
  result: ["contrast", "example", "similarity"],
  example: ["contrast", "contrast", "sequence"],
};

export const transitions: Generator<{ i: number; seed: number }> = {
  id: "rw-transition",
  version: 1,
  skillId: "transitions",
  meta: {
    patternName: "Choose the logical transition",
    concept: "Name the relationship between the two sentences first (contrast, cause and effect, example), then pick the word that signals it.",
    recognitionCues: ["The blank starts the second sentence", "Options are transition words"],
    fastestMethod: "Read the two sentences without the transition and say the relationship in your own words before looking at the options.",
    commonTraps: ["Picking a transition that sounds formal but signals the wrong relationship"],
    expectedSeconds: 50,
  },
  sample(r) {
    return { i: r.int(0, CLAUSE_PAIRS.length - 1), seed: r.int(0, 999) };
  },
  // One item per sentence pair, for the same reason.
  key: (p) => String(p.i),
  build({ i, seed }) {
    const p = CLAUSE_PAIRS[i]!;
    const pickFrom = (family: string, salt: number) => {
      const words = TRANSITION_WORDS[family]!;
      return words[(seed + salt) % words.length]!;
    };
    const key = pickFrom(p.rel, 0);
    const used = new Set([key]);
    const wrong = DISTRACTOR_FAMILIES[p.rel].map((family, j) => {
      let w = pickFrom(family, j + 1);
      for (let s = 2; used.has(w) && s < 8; s += 1) w = pickFrom(family, j + s);
      used.add(w);
      return { family, w };
    });
    const label = { contrast: "a contrast", result: "a result", example: "an example" }[p.rel];
    return {
      format: "mcq",
      stimulus: `${p.a}. ${BLANK} ${p.b}.`,
      stem: "Which choice completes the text with the most logical transition?",
      explanation: `The second sentence presents ${label} of what the first sentence describes, so "${key}" is the logical transition.`,
      difficulty: p.rel === "example" ? 2 : 3,
      choices: [
        { text: `${key},`, correct: true, rationale: `Signals ${label}, which is the relationship between the sentences.` },
        ...wrong.map(({ family, w }) => ({
          text: `${w},`,
          correct: false,
          distractorType: "wrong_relationship",
          rationale: `Signals ${family === "result" ? "a result" : family === "contrast" ? "a contrast" : family === "example" ? "an example" : family === "addition" ? "an added point" : family === "sequence" ? "a sequence in time" : "a similarity"}, which is not how the second sentence relates to the first.`,
        })),
      ],
    };
  },
  verify({ i }, d) {
    const p = CLAUSE_PAIRS[i]!;
    return exactlyKeyPasses(d, (c) => transitionFamily(c.text.replace(/,$/, "")) === p.rel);
  },
};

/* form, structure and sense ---------------------------------------------- */

export const agreement: Generator<{ i: number; plural: boolean }> = {
  id: "rw-subject-verb",
  version: 1,
  skillId: "form-structure-and-sense",
  meta: {
    patternName: "Subject-verb agreement across a phrase",
    concept: "The verb agrees with the head noun of the subject, not with a nearer noun inside a phrase that describes it.",
    recognitionCues: ["A long subject with \"of\", \"with\" or a clause before the verb", "Options are forms of one verb"],
    fastestMethod: "Cross out the phrase between the subject and the blank, then read the head noun with each verb.",
    commonTraps: ["Agreeing with the noun closest to the blank", "Choosing an -ing or to form, which leaves no main verb"],
    expectedSeconds: 40,
  },
  sample: (r) => ({ i: r.int(0, AGREEMENT.length - 1), plural: r.chance(0.5) }),
  key: (p) => `${p.i},${p.plural}`,
  build({ i, plural }) {
    const item = AGREEMENT[i]!;
    const head = plural ? item.plural : item.sing;
    const [vs, vp, ving, vto] = item.verb;
    const right = plural ? vp : vs;
    const wrongNumber = plural ? vs : vp;
    const sentence = item.text.replace("{S}", head).replace("{V}", BLANK);
    return {
      format: "mcq",
      stimulus: cap(sentence),
      stem: QUESTION,
      explanation: `The subject's head noun is "${head}", which is ${plural ? "plural" : "singular"}, so the verb must be "${right}". The phrase between them does not change that.`,
      difficulty: 3,
      choices: [
        { text: right, correct: true, rationale: `Agrees with the ${plural ? "plural" : "singular"} subject "${head}".` },
        { text: wrongNumber, correct: false, distractorType: "agreement_error", rationale: "Agrees with a nearby noun, not with the subject." },
        { text: ving, correct: false, distractorType: "fragment", rationale: "An -ing form cannot be the sentence's main verb, so the sentence becomes a fragment." },
        { text: vto, correct: false, distractorType: "fragment", rationale: "An infinitive cannot be the sentence's main verb." },
      ],
    };
  },
  verify({ i, plural }, d) {
    const item = AGREEMENT[i]!;
    if (!d.stimulus!.toLowerCase().includes(` ${plural ? item.plural : item.sing} `)) return "subject not in text";
    // Rule: a finite present-tense form whose number matches the head noun.
    return exactlyKeyPasses(d, (c) => {
      const t = c.text;
      if (t.startsWith("to ") || /ing\b/.test(t.split(" ")[0]!)) return false;
      const isSingularForm = t === item.verb[0];
      return isSingularForm === !plural && (t === item.verb[0] || t === item.verb[1]);
    });
  },
};

export const pronounAgreement: Generator<{ i: number; plural: boolean }> = {
  id: "rw-pronoun",
  version: 1,
  skillId: "form-structure-and-sense",
  meta: {
    patternName: "Pronoun-antecedent agreement",
    concept: "A possessive pronoun matches the number of the noun it refers to: its for one, their for more than one. It's and they're are contractions, not possessives.",
    recognitionCues: ["Options its, their, it's, they're"],
    fastestMethod: "Find the noun the pronoun refers to and ask: one or more than one?",
    commonTraps: ["Using their for a singular group noun such as council or company", "Confusing its with it's"],
    expectedSeconds: 30,
  },
  sample: (r) => ({ i: r.int(0, PRONOUNS.length - 1), plural: r.chance(0.5) }),
  key: (p) => `${p.i},${p.plural}`,
  build({ i, plural }) {
    const item = PRONOUNS[i]!;
    const noun = plural ? item.plural : item.sing;
    return {
      format: "mcq",
      stimulus: cap(item.text.replace("{N}", noun).replace("{P}", BLANK)),
      stem: QUESTION,
      explanation: `The pronoun refers to "${noun}", which is ${plural ? "plural" : "singular"}, so the possessive is "${plural ? "their" : "its"}".`,
      difficulty: plural ? 2 : 3,
      choices: [
        { text: plural ? "their" : "its", correct: true, rationale: `The ${plural ? "plural" : "singular"} possessive matches "${noun}".` },
        { text: plural ? "its" : "their", correct: false, distractorType: "number_agreement", rationale: "Does not match the number of the noun it refers to." },
        { text: "it's", correct: false, distractorType: "possessive_error", rationale: "\"It's\" means \"it is\", not possession." },
        { text: "they're", correct: false, distractorType: "possessive_error", rationale: "\"They're\" means \"they are\", not possession." },
      ],
    };
  },
  verify({ i, plural }, d) {
    const noun = plural ? PRONOUNS[i]!.plural : PRONOUNS[i]!.sing;
    if (!d.stimulus!.toLowerCase().includes(noun)) return "antecedent missing";
    return exactlyKeyPasses(d, (c) => c.text === (plural ? "their" : "its"));
  },
};

/** The tense a sentence's time cue requires, read from the sentence itself. */
export function requiredTense(sentence: string): "past" | "future" | "present-perfect" | null {
  if (/^Since\b|^So far\b/.test(sentence)) return "present-perfect";
  if (/^(Next|Tomorrow|Later this|Within the next|By the end of next|At its next)\b/.test(sentence)) return "future";
  if (/^(In \d{3,4}|In the \w+ century|In ancient|Last|During the last|Two years ago|\w+ years ago)\b/.test(sentence)) return "past";
  return null;
}

export function tenseOf(form: string): "past" | "future" | "present-perfect" | "present" | "past-perfect" {
  if (form.startsWith("will")) return "future";
  if (form.startsWith("had ")) return "past-perfect";
  if (form.startsWith("has ") || form.startsWith("have ")) return "present-perfect";
  if (/ed$|^(drove|made|built|rose|fell|won)$/.test(form)) return "past";
  return "present";
}

export const verbTense: Generator<number> = {
  id: "rw-verb-tense",
  version: 1,
  skillId: "form-structure-and-sense",
  meta: {
    patternName: "Verb tense from a time cue",
    concept: "A time expression fixes the tense: a past date takes the simple past; since takes the present perfect; next or tomorrow takes the future.",
    recognitionCues: ["A date, \"since\", \"next\" or \"ago\" at the start of the sentence"],
    fastestMethod: "Find the time cue first, then pick the only option in that tense.",
    commonTraps: ["Using the simple past with since"],
    expectedSeconds: 30,
  },
  sample: (r) => r.int(0, TENSES.length - 1),
  key: (i) => String(i),
  build(i) {
    const item = TENSES[i]!;
    const [right, ...wrong] = item.forms;
    return {
      format: "mcq",
      stimulus: item.text.replace("{V}", BLANK),
      stem: QUESTION,
      explanation: `The time cue at the start of the sentence calls for the ${item.cue.replace("-", " ")} tense: "${right}".`,
      difficulty: item.cue === "present-perfect" ? 3 : 2,
      choices: [
        { text: right, correct: true, rationale: "Matches the time cue." },
        ...wrong.map((w) => ({ text: w, correct: false, distractorType: "tense_shift", rationale: "Conflicts with the time the sentence describes." })),
      ],
    };
  },
  verify(i, d) {
    const need = requiredTense(d.stimulus!);
    if (!need) return "no time cue found";
    return exactlyKeyPasses(d, (c) => tenseOf(c.text) === need);
  },
};

export const possessives: Generator<number> = {
  id: "rw-possessive",
  version: 1,
  skillId: "form-structure-and-sense",
  meta: {
    patternName: "Singular and plural possessives",
    concept: "Singular possessive: add 's (the bird's). Plural possessive of a word ending in s: add only an apostrophe (the birds').",
    recognitionCues: ["Options differ only in apostrophes and s"],
    fastestMethod: "Decide one owner or several from the words before the blank, then place the apostrophe.",
    commonTraps: ["Leaving out the apostrophe in a plural possessive"],
    expectedSeconds: 35,
  },
  sample: (r) => r.int(0, POSSESSIVES.length - 1),
  key: (i) => String(i),
  build(i) {
    const item = POSSESSIVES[i]!;
    const [sing, plural, plain, bad] = item.forms;
    const right = item.number === "sing" ? sing : plural;
    const other = item.number === "sing" ? plural : sing;
    return {
      format: "mcq",
      stimulus: item.text.replace("{X}", BLANK),
      stem: QUESTION,
      explanation: `The words before the blank show ${item.number === "sing" ? "one owner" : "more than one owner"}, so the ${item.number === "sing" ? "singular" : "plural"} possessive "${right}" is needed.`,
      difficulty: 3,
      choices: [
        { text: right, correct: true, rationale: "Correct number and correct possessive form." },
        { text: other, correct: false, distractorType: "number_agreement", rationale: "Possessive, but the wrong number of owners." },
        { text: plain, correct: false, distractorType: "possessive_error", rationale: "Plural, but not possessive." },
        { text: bad, correct: false, distractorType: "possessive_error", rationale: "Not a standard spelling of the possessive." },
      ],
    };
  },
  verify(i, d) {
    const item = POSSESSIVES[i]!;
    // Number from the determiner, read from the sentence.
    const plural = /^(All|Both|Several|Many|The two|The three|The four)\b/.test(d.stimulus!);
    if (plural !== (item.number === "plural")) return "determiner disagrees with the entry";
    return exactlyKeyPasses(d, (c) => c.text === (plural ? item.forms[1] : item.forms[0]));
  },
};

export const RW_GENERATORS: GeneratorGroup[] = [
  {
    domainId: "standard-english-conventions",
    generators: [semicolonJoin, conjunctiveAdverb, agreement, pronounAgreement, verbTense, possessives],
  },
  { domainId: "expression-of-ideas", generators: [transitions] },
];
