import { describe, expect, it } from "vitest";
import { assembleModule, distributeAny, type PoolItem } from "@/lib/domain/assembly";
import { mulberry32 } from "@/lib/domain/forms";
import { buildGeneratedBank } from "@/lib/generators";
import { contentHash, fitsGridIn, normaliseForHash, sharedGates } from "@/lib/generators/core";
import { evaluate, parseNumber, sameFunction } from "@/lib/generators/expr";
import { gridForms } from "@/lib/generators/format";
import { q } from "@/lib/generators/rational";
import { parsePi, squareOf } from "@/lib/generators/math-geometry";
import { gradeTypedAnswer } from "@/lib/content/types";
import { validateSeedQuestions } from "@/lib/content/questions";

describe("exact arithmetic and parsing", () => {
  it("evaluates printed expressions exactly, including the typographic minus", () => {
    expect(evaluate("3(x − 2)^2 + 4", { x: 5 }).eq(31)).toBe(true);
    expect(evaluate("(2x + 1)(x − 5)", { x: q(1, 2) }).eq(q(-9))).toBe(true);
    expect(evaluate("−x^2", { x: 3 }).eq(-9)).toBe(true);
    expect(parseNumber("−7/4").eq(q(-7, 4))).toBe(true);
    expect(parseNumber("$237.50").eq(q(475, 2))).toBe(true);
  });

  it("tells equivalent and non-equivalent expressions apart", () => {
    expect(sameFunction("(x + 3)(x − 5)", "x^2 − 2x − 15")).toBe(true);
    expect(sameFunction("(x + 3)(x − 5)", "x^2 + 2x − 15")).toBe(false);
  });

  it("reads π multiples and radicals exactly", () => {
    expect(parsePi("5π/6").eq(q(5, 6))).toBe(true);
    expect(parsePi("π").eq(1)).toBe(true);
    expect(squareOf("6√3").eq(108)).toBe(true);
  });
});

describe("grid-in rules", () => {
  it("accepts the fraction and full-width decimals, not short ones", () => {
    const forms = gridForms(q(47, 58));
    expect(forms).toContain(".8103");
    expect(gradeTypedAnswer("0.81", forms)).toBe(false);
    expect(fitsGridIn("123/45")).toBe(false);
    expect(fitsGridIn("-17/12")).toBe(true);
  });
});

describe("shared gates", () => {
  it("rejects duplicate options, keeping maths symbols significant", () => {
    expect(normaliseForHash("x + 3")).not.toBe(normaliseForHash("x − 3"));
    const bad = sharedGates({
      format: "mcq",
      stem: "s",
      explanation: "e",
      difficulty: 2,
      choices: [
        { text: "1", correct: true, rationale: "r" },
        { text: "1", correct: false, distractorType: "sign_error", rationale: "r" },
        { text: "2", correct: false, distractorType: "sign_error", rationale: "r" },
        { text: "3", correct: false, distractorType: "sign_error", rationale: "r" },
      ],
    });
    expect(bad).toBe("duplicate option text");
  });

  it("hashes content independently of option order", () => {
    const a = contentHash({ stem: "s", choices: [{ text: "1", correct: true, rationale: "" }, { text: "2", correct: false, rationale: "" }] });
    const b = contentHash({ stem: "s", choices: [{ text: "2", correct: false, rationale: "" }, { text: "1", correct: true, rationale: "" }] });
    expect(a).toBe(b);
  });
});

describe("generated bank", () => {
  const bank = buildGeneratedBank(0.1);

  it("passes the seed schema with unique ids and content", () => {
    expect(validateSeedQuestions(bank.questions)).toEqual([]);
    expect(new Set(bank.questions.map((x) => x.contentHash)).size).toBe(bank.questions.length);
  });

  it("is deterministic", () => {
    const again = buildGeneratedBank(0.1);
    expect(again.questions.map((x) => x.contentHash)).toEqual(bank.questions.map((x) => x.contentHash));
  });

  it("puts exactly one key on every multiple-choice item and a grid-able answer on every type-in", () => {
    for (const item of bank.questions) {
      if (item.format === "spr") expect(item.acceptedAnswers!.some(fitsGridIn)).toBe(true);
      else expect(item.choices!.filter((c) => c.isCorrect)).toHaveLength(1);
    }
  });
});

describe("module assembly", () => {
  const pool: PoolItem[] = [];
  const domains = [
    { domainId: "a", weight: 0.5 },
    { domainId: "b", weight: 0.3 },
    { domainId: "c", weight: 0.2 },
  ];
  // Domain a is flooded; b and c are small. Many items share generators.
  for (let i = 0; i < 400; i += 1) pool.push({ id: `a${i}`, difficulty: (i % 5) + 1, domainId: "a", generatorId: `ga${i % 8}` });
  for (let i = 0; i < 30; i += 1) pool.push({ id: `b${i}`, difficulty: (i % 5) + 1, domainId: "b", generatorId: `gb${i % 6}` });
  for (let i = 0; i < 20; i += 1) pool.push({ id: `c${i}`, difficulty: (i % 5) + 1, domainId: "c", generatorId: null });

  const run = () =>
    assembleModule({
      pool,
      questionCount: 20,
      difficultyMix: { 1: 3, 2: 5, 3: 6, 4: 4, 5: 2 },
      domains,
      random: mulberry32(9),
    });

  it("respects the domain mix even when one domain floods the pool", () => {
    const res = run();
    expect(res.ids).toHaveLength(20);
    expect(res.byDomain).toEqual({ a: 10, b: 6, c: 4 });
  });

  it("uses each generator at most once when the pool allows it", () => {
    const res = run();
    const gens = res.ids.map((id) => pool.find((p) => p.id === id)!.generatorId).filter(Boolean);
    const counts = new Map<string, number>();
    for (const g of gens) counts.set(g!, (counts.get(g!) ?? 0) + 1);
    // Domain a has 8 generators for 10 slots, so 2 repeats are forced; b has 6 for 6.
    const repeats = [...counts.values()].reduce((s, n) => s + n - 1, 0);
    expect(repeats).toBeLessThanOrEqual(2);
  });

  it("is reproducible for a seed and never repeats a question", () => {
    expect(run().ids).toEqual(run().ids);
    expect(new Set(run().ids).size).toBe(20);
  });

  it("splits integers by weight exactly", () => {
    expect(distributeAny(27, [0.26, 0.28, 0.2, 0.26]).reduce((a, b) => a + b, 0)).toBe(27);
  });
});
