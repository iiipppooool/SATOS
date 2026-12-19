import { describe, expect, it } from "vitest";
import {
  AuditSchema,
  DraftSchema,
  SKILL_SPECS,
  auditVerdict,
  estimateCostUSD,
  jaccard,
  localGates,
  passageWordCounts,
  shingles,
  type Draft,
} from "@/lib/llm-pipeline";
import { ALL_SKILLS } from "@/lib/domain/taxonomy";
import { ImportRowSchema } from "@/lib/import-schema";

const spec = SKILL_SPECS.find((s) => s.skillId === "inferences")!;

function draft(overrides: Partial<Draft> = {}): Draft {
  const words = Array.from({ length: 70 }, (_, i) => `word${i}`).join(" ");
  return DraftSchema.parse({
    stimulusTitle: null,
    stimulus: `${words} so the researchers concluded that ______`,
    stem: "Which choice most logically completes the text?",
    choices: [
      { text: "the tide was rising", isCorrect: true, distractorType: null, rationale: "Follows." },
      { text: "the tide was falling", isCorrect: false, distractorType: "plausible_paraphrase", rationale: "Not supported." },
      { text: "fish prefer warm water", isCorrect: false, distractorType: "true_but_irrelevant", rationale: "Irrelevant." },
      { text: "the study was flawed", isCorrect: false, distractorType: "too_broad", rationale: "Overreaches." },
    ],
    explanation: "The passage says so.",
    difficulty: 3,
    patternName: "Inference",
    concept: "Complete the logic.",
    recognitionCues: ["Ends in a blank"],
    fastestMethod: "Predict, then match.",
    commonTraps: ["Outside knowledge"],
    selfCheck: {
      keyIsTheOnlyDefensibleAnswer: true,
      factsAreWellEstablishedOrFictional: true,
      originalNotAdaptedFromAPublishedTest: true,
    },
    ...overrides,
  });
}

describe("LLM pipeline local gates", () => {
  it("passes a well-formed draft", () => {
    expect(localGates(spec, draft())).toBeNull();
  });

  it("rejects drafts the writer itself flagged", () => {
    const d = draft();
    d.selfCheck.keyIsTheOnlyDefensibleAnswer = false;
    expect(localGates(spec, d)).toBe("writer flagged ambiguity");
  });

  it("rejects two keys, duplicate options and untyped distractors", () => {
    const two = draft();
    two.choices[1]!.isCorrect = true;
    expect(localGates(spec, two)).toBe("not exactly one key");
    const dup = draft();
    dup.choices[2]!.text = "The tide was rising.";
    expect(localGates(spec, dup)).toBe("duplicate options");
    const untyped = draft();
    untyped.choices[3]!.distractorType = null;
    expect(localGates(spec, untyped)).toBe("distractor without a type");
  });

  it("enforces the required blank, unfilled placeholders and passage length", () => {
    expect(localGates(spec, draft({ stimulus: "Too short and no blank." }))).toBe("missing required stimulus element");
    expect(localGates(spec, draft({ stem: "How would [the author] respond?" }))).toBe("unfilled placeholder in stem");
    expect(localGates(spec, draft({ stimulus: "Short passage ending ______" }))).toMatch(/passage length/);
  });

  it("counts each text of a paired passage separately and skips table rows", () => {
    const cross = SKILL_SPECS.find((s) => s.skillId === "cross-text-connections")!;
    expect(passageWordCounts(cross, "Text 1\none two three\nText 2\nfour five")).toEqual([3, 2]);
    const quant = SKILL_SPECS.find((s) => s.skillId === "command-of-evidence-quantitative")!;
    expect(passageWordCounts(quant, "A short claim here.\nYear   Count\n2020   40")).toEqual([4]);
  });

  it("detects near-duplicate passages but not unrelated ones", () => {
    const a = shingles("the old lighthouse on the northern cape was rebuilt after a storm destroyed its lamp room in winter");
    const b = shingles("the old lighthouse on the northern cape was rebuilt after a storm destroyed its lamp room in spring");
    const c = shingles("bees communicate the location of flowers through a series of movements known as the waggle dance");
    expect(jaccard(a, b)).toBeGreaterThan(0.35);
    expect(jaccard(a, c)).toBe(0);
  });
});

describe("blind audit verdict", () => {
  const ok = AuditSchema.parse({ answer: "B", otherDefensible: [], confidence: "high", problems: [] });

  it("accepts only a confident, matching, unambiguous answer", () => {
    expect(auditVerdict("B", ok)).toBeNull();
    expect(auditVerdict("C", ok)).toBe("auditor chose a different answer");
    expect(auditVerdict("B", { ...ok, otherDefensible: ["D"] })).toBe("auditor found another defensible option");
    expect(auditVerdict("B", { ...ok, confidence: "medium" })).toBe("auditor confidence medium");
    expect(auditVerdict("B", { ...ok, problems: ["date is wrong"] })).toBe("auditor reported a problem");
  });
});

describe("pipeline configuration", () => {
  it("targets only real skills", () => {
    const ids = new Set(ALL_SKILLS.map((s) => s.id));
    for (const s of SKILL_SPECS) expect(ids.has(s.skillId)).toBe(true);
  });

  it("estimates more drafts than accepted questions", () => {
    const est = estimateCostUSD(100);
    expect(est.drafts).toBeGreaterThan(100);
    expect(est.usd).toBeGreaterThan(0);
  });

  it("writes rows the importer accepts", () => {
    const row = {
      skillId: "inferences",
      difficulty: 3,
      format: "mcq",
      stem: "Which choice most logically completes the text?",
      stimulus: "Passage ______",
      explanation: "Because.",
      choices: ["A", "B", "C", "D"].map((label, i) => ({ label, text: `option ${i}`, isCorrect: i === 0, rationale: "r" })),
      generatorId: "llm-inferences",
      generatorVersion: "rw-llm-v1",
      qaStatus: "llm_audited",
    };
    expect(ImportRowSchema.safeParse(row).success).toBe(true);
  });
});
