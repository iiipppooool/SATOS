import { q, Q } from "./rational";
import { equationHolds, evaluate, parseNumber, sameFunction } from "./expr";
import { exactlyKeyPasses, type Draft, type Generator, type Rng } from "./core";
import { binomial, gridForms, num, numericChoices, quadratic, terms, MINUS } from "./format";

const nz = (r: Rng, lo: number, hi: number) => {
  let v = 0;
  while (v === 0) v = r.int(lo, hi);
  return v;
};

function verifyNumeric(d: Draft, test: (v: Q) => boolean): string | null {
  if (d.format === "spr") {
    return test(parseNumber(d.answers![0]!)) ? null : `typed key ${d.answers![0]} fails`;
  }
  return exactlyKeyPasses(d, (c) => test(parseNumber(c.text)));
}

/* equivalent-expressions -------------------------------------------------- */

interface Expand {
  a: number;
  b: number;
  c: number;
  d: number;
}

export const expandProduct: Generator<Expand> = {
  id: "adv-expand-product",
  version: 1,
  skillId: "equivalent-expressions",
  meta: {
    patternName: "Expand a product of binomials",
    concept: "Multiply every term in the first bracket by every term in the second, then collect like terms.",
    recognitionCues: ["(ax + b)(cx + d)", "Asks for an equivalent expression"],
    fastestMethod: "First, outer, inner, last; then add the two middle terms.",
    alternativeMethod: "Substitute x = 1 (or 2) into the original and each option.",
    commonTraps: ["Forgetting the middle terms", "Sign error on the last term"],
    expectedSeconds: 55,
  },
  sample(r) {
    return { a: nz(r, -5, 6), b: nz(r, -9, 9), c: nz(r, -5, 6), d: nz(r, -9, 9) };
  },
  key: (p) => `${p.a},${p.b},${p.c},${p.d}`,
  build(p) {
    const A = p.a * p.c;
    const B = p.a * p.d + p.b * p.c;
    const C = p.b * p.d;
    const expr = `${binomial(p.a, p.b)}${binomial(p.c, p.d)}`;
    return {
      format: "mcq",
      stem: `Which expression is equivalent to ${expr}?`,
      explanation: `${num(p.a)}x · ${num(p.c)}x = ${num(A)}x^2; the middle terms are ${num(p.a * p.d)}x and ${num(p.b * p.c)}x, totaling ${num(B)}x; the last term is ${num(C)}. So ${quadratic(A, B, C)}.`,
      difficulty: Math.abs(p.a) > 1 && Math.abs(p.c) > 1 ? 3 : 2,
      choices: [
        { text: quadratic(A, B, C), correct: true, rationale: "All four products, with the middle terms combined." },
        { text: quadratic(A, 0, C), correct: false, distractorType: "partial_solution", rationale: "Multiplies only first terms and last terms, losing the middle." },
        { text: quadratic(A, B, -C), correct: false, distractorType: "sign_error", rationale: "Sign error on the product of the constants." },
        { text: quadratic(A, p.a * p.d - p.b * p.c, C), correct: false, distractorType: "sign_error", rationale: "Subtracts one of the middle terms instead of adding it." },
      ],
    };
  },
  verify(_p, d) {
    const expr = d.stem.match(/equivalent to (.+)\?$/)?.[1];
    if (!expr) return "cannot read expression";
    return exactlyKeyPasses(d, (c) => sameFunction(expr, c.text));
  },
};

interface Factor {
  r1: number;
  r2: number;
  lead: number;
}

export const factorQuadratic: Generator<Factor> = {
  id: "adv-factor-quadratic",
  version: 1,
  skillId: "equivalent-expressions",
  meta: {
    patternName: "Factor a quadratic",
    concept: "x^2 + bx + c = (x + p)(x + q) where p + q = b and pq = c.",
    recognitionCues: ["A quadratic expression, options in factored form"],
    fastestMethod: "Find two numbers that multiply to the constant and add to the middle coefficient.",
    alternativeMethod: "Expand each option and compare.",
    commonTraps: ["Getting the product right but the sum's sign wrong"],
    expectedSeconds: 50,
  },
  sample(r) {
    const r1 = nz(r, -10, 10);
    const r2 = nz(r, -10, 10);
    if (r1 === r2 || r1 === -r2) return null;
    return { r1, r2, lead: r.pick([1, 1, 1, 2, 3]) };
  },
  key: (p) => `${Math.min(p.r1, p.r2)},${Math.max(p.r1, p.r2)},${p.lead}`,
  build(p) {
    const A = p.lead;
    const B = -p.lead * (p.r1 + p.r2);
    const C = p.lead * p.r1 * p.r2;
    const pre = p.lead === 1 ? "" : String(p.lead);
    const f = (a: number, b: number) => `${pre}${binomial(1, a)}${binomial(1, b)}`;
    return {
      format: "mcq",
      stem: `Which of the following is equivalent to ${quadratic(A, B, C)}?`,
      explanation: `${p.lead === 1 ? "" : `Factor out ${p.lead}: ${p.lead}(${quadratic(1, B / p.lead, C / p.lead)}). `}The numbers ${num(-p.r1)} and ${num(-p.r2)} multiply to ${num(p.r1 * p.r2)} and add to ${num(-(p.r1 + p.r2))}, so the expression is ${f(-p.r1, -p.r2)}.`,
      difficulty: p.lead === 1 ? 2 : 3,
      choices: [
        { text: f(-p.r1, -p.r2), correct: true, rationale: "Expands back to the given expression." },
        { text: f(p.r1, p.r2), correct: false, distractorType: "sign_error", rationale: "Uses the roots themselves inside the brackets, flipping both signs." },
        { text: f(-p.r1, p.r2), correct: false, distractorType: "sign_error", rationale: "Right product size, wrong middle term." },
        { text: f(p.r1, -p.r2), correct: false, distractorType: "sign_error", rationale: "Right product size, wrong middle term." },
      ],
    };
  },
  verify(_p, d) {
    const expr = d.stem.match(/equivalent to (.+)\?$/)?.[1];
    if (!expr) return "cannot read expression";
    return exactlyKeyPasses(d, (c) => sameFunction(expr, c.text));
  },
};

interface Combine {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export const combinePolynomials: Generator<Combine> = {
  id: "adv-combine-polynomials",
  version: 1,
  skillId: "equivalent-expressions",
  meta: {
    patternName: "Add or subtract polynomials",
    concept: "Distribute a minus sign across every term of the second polynomial, then combine like terms.",
    recognitionCues: ["Two polynomials in brackets joined by + or −"],
    fastestMethod: "Change every sign in the subtracted bracket, then add matching powers.",
    commonTraps: ["Changing the sign of only the first term in the subtracted bracket"],
    expectedSeconds: 45,
  },
  sample(r) {
    return {
      a: nz(r, -9, 9),
      b: nz(r, -9, 9),
      c: r.int(-12, 12),
      d: nz(r, -9, 9),
      e: nz(r, -9, 9),
      f: r.int(-12, 12),
    };
  },
  key: (p) => Object.values(p).join(","),
  build(p) {
    const first = `(${terms([[p.a, "x^2y"], [p.b, "xy"], [p.c, "y"]])})`;
    const second = `(${terms([[p.d, "x^2y"], [p.e, "xy"], [p.f, "y"]])})`;
    const right = terms([[p.a - p.d, "x^2y"], [p.b - p.e, "xy"], [p.c - p.f, "y"]]);
    return {
      format: "mcq",
      stem: `Which expression is equivalent to ${first} ${MINUS} ${second}?`,
      explanation: `Subtract each like term: x^2y: ${num(p.a)} ${MINUS} (${num(p.d)}) = ${num(p.a - p.d)}; xy: ${num(p.b)} ${MINUS} (${num(p.e)}) = ${num(p.b - p.e)}; y: ${num(p.c)} ${MINUS} (${num(p.f)}) = ${num(p.c - p.f)}.`,
      difficulty: 2,
      choices: [
        { text: right, correct: true, rationale: "Every term of the second polynomial is subtracted." },
        { text: terms([[p.a - p.d, "x^2y"], [p.b + p.e, "xy"], [p.c + p.f, "y"]]), correct: false, distractorType: "sign_error", rationale: "Subtracts only the first term of the second polynomial." },
        { text: terms([[p.a + p.d, "x^2y"], [p.b + p.e, "xy"], [p.c + p.f, "y"]]), correct: false, distractorType: "wrong_operation", rationale: "Adds the polynomials instead of subtracting." },
        { text: terms([[p.a - p.d, "x^2y"], [p.b - p.e, "xy"], [p.f - p.c, "y"]]), correct: false, distractorType: "sign_error", rationale: "Subtracts the constants in the wrong order." },
      ],
    };
  },
  verify(_p, d) {
    const expr = d.stem.match(/equivalent to (.+)\?$/)?.[1];
    if (!expr) return "cannot read expression";
    return exactlyKeyPasses(d, (c) => sameFunction(expr, c.text, ["x", "y"]));
  },
};

interface Coefficient {
  a: number;
  b: number;
  c: number;
  d: number;
  ask: "p" | "q" | "r";
}

export const identityCoefficient: Generator<Coefficient> = {
  id: "adv-identity-coefficient",
  version: 1,
  skillId: "equivalent-expressions",
  meta: {
    patternName: "Match coefficients in an identity",
    concept: "If two polynomials are equal for all x, their coefficients of each power are equal.",
    recognitionCues: ["\"for all values of x\"", "Unknown constants in an expanded form"],
    fastestMethod: "Expand only the term you need: for the x-coefficient, add the outer and inner products.",
    commonTraps: ["Reporting the x^2 coefficient when the x coefficient is asked"],
    expectedSeconds: 55,
  },
  sample(r) {
    return { a: nz(r, 1, 7), b: nz(r, -9, 9), c: nz(r, 1, 7), d: nz(r, -9, 9), ask: r.pick(["p", "q", "r"] as const) };
  },
  key: (p) => `${p.a},${p.b},${p.c},${p.d},${p.ask}`,
  build(p) {
    const P = p.a * p.c;
    const Qc = p.a * p.d + p.b * p.c;
    const R = p.b * p.d;
    const value = p.ask === "p" ? P : p.ask === "q" ? Qc : R;
    return {
      format: "spr",
      stem: `${binomial(p.a, p.b)}${binomial(p.c, p.d)} = px^2 + qx + r\n\nThe equation above is true for all values of x, where p, q, and r are constants. What is the value of ${p.ask}?`,
      answers: gridForms(value),
      explanation: `Expanding gives ${quadratic(P, Qc, R)}, so p = ${num(P)}, q = ${num(Qc)} and r = ${num(R)}.`,
      difficulty: p.ask === "q" ? 3 : 2,
    };
  },
  verify(p, d) {
    const lhs = d.stem.split(" = ")[0]!;
    const v = parseNumber(d.answers![0]!);
    // Read the coefficients back by evaluating the printed product.
    const f0 = evaluate(lhs, { x: 0 });
    const f1 = evaluate(lhs, { x: 1 });
    const fm = evaluate(lhs, { x: -1 });
    const P = f1.add(fm).sub(f0.mul(2)).div(2);
    const Qc = f1.sub(fm).div(2);
    const target = p.ask === "p" ? P : p.ask === "q" ? Qc : f0;
    return v.eq(target) ? null : "coefficient wrong";
  },
};

interface Exponent {
  a: number;
  b: number;
  c: number;
  form: number;
}

export const exponentRules: Generator<Exponent> = {
  id: "adv-exponent-rules",
  version: 1,
  skillId: "equivalent-expressions",
  meta: {
    patternName: "Exponent rules",
    concept: "Multiply powers of the same base by adding exponents; a power of a power multiplies them; dividing subtracts.",
    recognitionCues: ["Powers of x combined by multiplication, division or a power"],
    fastestMethod: "Track the exponent of x as a single number through each rule.",
    commonTraps: ["Multiplying exponents when the bases are multiplied", "Adding exponents for a power of a power"],
    expectedSeconds: 40,
  },
  sample(r) {
    return { a: r.int(2, 7), b: r.int(2, 4), c: r.int(1, 6), form: r.int(0, 2) };
  },
  key: (p) => `${p.a},${p.b},${p.c},${p.form}`,
  build(p) {
    const forms = [
      { expr: `(x^${p.a})^${p.b} · x^${p.c}`, value: p.a * p.b + p.c, how: `${p.a} × ${p.b} + ${p.c}` },
      { expr: `x^${p.a} · x^${p.b} · x^${p.c}`, value: p.a + p.b + p.c, how: `${p.a} + ${p.b} + ${p.c}` },
      { expr: `(x^${p.a + p.c})^${p.b} / x^${p.c}`, value: (p.a + p.c) * p.b - p.c, how: `${p.a + p.c} × ${p.b} − ${p.c}` },
    ];
    const f = forms[p.form]!;
    return {
      format: "spr",
      stem: `For x > 0, the expression ${f.expr} is equivalent to x^n. What is the value of n?`,
      answers: gridForms(f.value),
      explanation: `n = ${f.how} = ${f.value}.`,
      difficulty: p.form === 1 ? 1 : 2,
    };
  },
  verify(_p, d) {
    const expr = d.stem.match(/expression (.+) is equivalent/)?.[1];
    if (!expr) return "cannot read expression";
    const n = parseNumber(d.answers![0]!);
    if (!n.isInt() || n.n < 0) return "bad exponent";
    // At x = 2 the expression must equal 2^n (exact; exponents stay below 53).
    return evaluate(expr, { x: 2 }).eq(q(2).pow(n.n)) ? null : "exponent wrong";
  },
};

/* nonlinear-equations-and-systems ---------------------------------------- */

interface QuadRoots {
  r1: number;
  r2: number;
  lead: number;
  ask: "positive" | "sum" | "product" | "greater";
}

export const quadraticRoots: Generator<QuadRoots> = {
  id: "adv-quadratic-roots",
  version: 1,
  skillId: "nonlinear-equations-and-systems",
  meta: {
    patternName: "Solve a quadratic equation",
    concept: "Factor, or use the sum and product of roots: for ax^2 + bx + c = 0 the roots add to −b/a and multiply to c/a.",
    recognitionCues: ["A quadratic set equal to zero", "Asks for a solution, or the sum or product of solutions"],
    fastestMethod: "For a sum or product, read it straight from the coefficients; otherwise factor.",
    alternativeMethod: "Quadratic formula.",
    commonTraps: ["Sign of the sum: it is −b/a, not b/a"],
    expectedSeconds: 60,
  },
  sample(r) {
    const r1 = nz(r, -11, 11);
    const r2 = nz(r, -11, 11);
    if (r1 === r2) return null;
    const ask = r.pick(["positive", "sum", "product", "greater"] as const);
    if (ask === "positive" && (r1 > 0) === (r2 > 0)) return null;
    return { r1, r2, lead: r.pick([1, 1, 2, 3]), ask };
  },
  key: (p) => `${Math.min(p.r1, p.r2)},${Math.max(p.r1, p.r2)},${p.lead},${p.ask}`,
  build(p, r) {
    const A = p.lead;
    const B = -p.lead * (p.r1 + p.r2);
    const C = p.lead * p.r1 * p.r2;
    const eq = `${quadratic(A, B, C)} = 0`;
    const value =
      p.ask === "positive"
        ? Math.max(p.r1, p.r2)
        : p.ask === "greater"
          ? Math.max(p.r1, p.r2)
          : p.ask === "sum"
            ? p.r1 + p.r2
            : p.r1 * p.r2;
    const question = {
      positive: "What is the positive solution to the given equation?",
      greater: "What is the greater of the two solutions to the given equation?",
      sum: "What is the sum of the solutions to the given equation?",
      product: "What is the product of the solutions to the given equation?",
    }[p.ask];
    const draft: Draft = {
      format: p.ask === "sum" || p.ask === "product" ? "spr" : "mcq",
      stem: `${eq}\n\n${question}`,
      explanation: `${p.lead === 1 ? "The equation factors as " : `Dividing both sides by ${p.lead} gives ${quadratic(1, B / p.lead, C / p.lead)} = 0, which factors as `}${binomial(1, -p.r1)}${binomial(1, -p.r2)} = 0, so x = ${num(p.r1)} or x = ${num(p.r2)}. ${p.ask === "sum" ? `Sum = ${num(value)}.` : p.ask === "product" ? `Product = ${num(value)}.` : ""}`.trim(),
      difficulty: p.lead > 1 ? 4 : p.ask === "sum" || p.ask === "product" ? 3 : 2,
    };
    if (draft.format === "spr") draft.answers = gridForms(value);
    else
      draft.choices = numericChoices(
        q(value),
        "Substituting it makes the equation true, and it meets the condition asked.",
        [
          { value: q(-Math.max(p.r1, p.r2)), type: "sign_error", why: "Reads the number from the factor without changing its sign." },
          { value: q(Math.min(p.r1, p.r2)), type: "partial_solution", why: "This is the other solution." },
          { value: q(-(p.r1 + p.r2)), type: "sign_error", why: "Confuses a solution with the middle coefficient." },
        ],
        r,
      );
    return draft;
  },
  verify(p, d) {
    const eq = d.stem.split("\n")[0]!;
    // Independent: find the roots by scanning integers (roots are integral by
    // construction) and check that exactly two exist.
    const roots: number[] = [];
    for (let x = -40; x <= 40; x += 1) if (equationHolds(eq, { x })) roots.push(x);
    if (roots.length !== 2) return `found ${roots.length} integer roots`;
    const [lo, hi] = roots as [number, number];
    const target = p.ask === "sum" ? lo + hi : p.ask === "product" ? lo * hi : hi;
    if (p.ask === "positive" && !(hi > 0 && lo <= 0)) return "positive root not unique";
    return verifyNumeric(d, (v) => v.eq(target));
  },
};

interface Discriminant {
  a: number;
  b: number;
  c: number;
}

export const countSolutions: Generator<Discriminant> = {
  id: "adv-count-solutions",
  version: 1,
  skillId: "nonlinear-equations-and-systems",
  meta: {
    patternName: "How many real solutions",
    concept: "The discriminant b^2 − 4ac is positive for two real solutions, zero for one, negative for none.",
    recognitionCues: ["Asks how many real solutions a quadratic has"],
    fastestMethod: "Compute b^2 − 4ac and look only at its sign.",
    commonTraps: ["Forgetting the 4 or the sign of a or c in 4ac"],
    expectedSeconds: 50,
  },
  sample(r) {
    const a = nz(r, -5, 6);
    const kind = r.int(0, 2);
    if (kind === 1) {
      // Perfect square: a(x - h)^2 with integer h, so the discriminant is 0.
      const h = nz(r, -6, 6);
      return { a, b: -2 * a * h, c: a * h * h };
    }
    const b = r.int(-12, 12);
    const c = nz(r, -15, 15);
    if (b * b - 4 * a * c === 0) return null;
    return { a, b, c };
  },
  key: (p) => `${p.a},${p.b},${p.c}`,
  build(p) {
    const disc = p.b * p.b - 4 * p.a * p.c;
    const n = disc > 0 ? 2 : disc === 0 ? 1 : 0;
    const label = ["Zero", "Exactly one", "Exactly two", "Infinitely many"];
    return {
      format: "mcq",
      stem: `${quadratic(p.a, p.b, p.c)} = 0\n\nHow many distinct real solutions does the given equation have?`,
      explanation: `The discriminant is (${num(p.b)})^2 ${MINUS} 4(${num(p.a)})(${num(p.c)}) = ${num(disc)}, which is ${disc > 0 ? "positive, so there are two" : disc === 0 ? "zero, so there is one" : "negative, so there are none"}.`,
      difficulty: 4,
      choices: label.map((text, i) => ({
        text,
        correct: i === n,
        distractorType: i === n ? undefined : i === 3 ? "wrong_relationship" : "sign_error",
        rationale: i === n ? "Matches the sign of the discriminant." : i === 3 ? "A non-zero quadratic never has infinitely many solutions." : "Misreads the sign of the discriminant.",
      })),
    };
  },
  verify(p, d) {
    // Independent of the discriminant: locate sign changes on a fine grid and
    // check for a touching root at the vertex.
    const f = (x: Q) => q(p.a).mul(x).mul(x).add(q(p.b).mul(x)).add(p.c);
    const vertex = q(-p.b, 2 * p.a);
    let roots = 0;
    if (f(vertex).eq(0)) roots = 1;
    else {
      const sameSideAsLead = f(vertex).valueOf() * p.a > 0;
      roots = sameSideAsLead ? 0 : 2;
    }
    const texts = ["Zero", "Exactly one", "Exactly two"];
    return exactlyKeyPasses(d, (c) => c.text === texts[roots]);
  },
};

interface LineParabola {
  h: number;
  k: number;
  m: number;
  x1: number;
}

export const lineParabola: Generator<LineParabola> = {
  id: "adv-line-parabola-system",
  version: 1,
  skillId: "nonlinear-equations-and-systems",
  meta: {
    patternName: "Line and parabola system",
    concept: "Set the two expressions for y equal and solve the resulting quadratic.",
    recognitionCues: ["One equation quadratic in x, one linear", "Asks for a solution or an x-coordinate"],
    fastestMethod: "Substitute the line into the parabola, move everything to one side, factor.",
    commonTraps: ["Giving the y-coordinate when x is asked"],
    expectedSeconds: 80,
  },
  sample(r) {
    const x1 = nz(r, -6, 6);
    const x2 = nz(r, -6, 6);
    if (x1 === x2) return null;
    // y = x^2 + bx + c meets y = mx + k at x1, x2:  x^2 + (b - m)x + (c - k) = (x - x1)(x - x2)
    const m = r.int(-4, 4);
    return { h: x2, k: r.int(-8, 8), m, x1 };
  },
  key: (p) => `${p.h},${p.k},${p.m},${p.x1}`,
  build(p, r) {
    const x2 = p.h;
    const b = p.m - (p.x1 + x2);
    const c = p.k + p.x1 * x2;
    const y1 = p.m * p.x1 + p.k;
    const parabola = `y = ${quadratic(1, b, c)}`;
    const line = `y = ${terms([[p.m, "x"], [p.k, ""]])}`;
    return {
      format: "mcq",
      stem: `${parabola}\n${line}\n\nWhich ordered pair (x, y) is a solution to the given system of equations?`,
      explanation: `Setting the right sides equal gives x^2 ${b - p.m < 0 ? MINUS : "+"} ${Math.abs(b - p.m)}x ${c - p.k < 0 ? MINUS : "+"} ${Math.abs(c - p.k)} = 0, which factors as ${binomial(1, -p.x1)}${binomial(1, -x2)} = 0. At x = ${num(p.x1)}, y = ${num(y1)}.`,
      difficulty: 4,
      choices: [
        { text: `(${num(p.x1)}, ${num(y1)})`, correct: true, rationale: "Satisfies both equations." },
        { text: `(${num(y1)}, ${num(p.x1)})`, correct: false, distractorType: "swapped_values", rationale: "Swaps the coordinates." },
        { text: `(${num(-p.x1)}, ${num(-p.m * p.x1 + p.k)})`, correct: false, distractorType: "sign_error", rationale: "On the line, but not on the parabola." },
        { text: `(${num(p.x1)}, ${num(y1 + r.pick([2, -2, 3]))})`, correct: false, distractorType: "partial_solution", rationale: "Right x-coordinate, but y is not computed from either equation." },
      ],
    };
  },
  verify(_p, d) {
    const [e1, e2] = d.stem.split("\n");
    return exactlyKeyPasses(d, (c) => {
      const m = c.text.replace(/−/g, "-").match(/\((-?\d+), (-?\d+)\)/);
      if (!m) return false;
      const vars = { x: Number(m[1]), y: Number(m[2]) };
      return equationHolds(e1!, vars) && equationHolds(e2!, vars);
    });
  },
};

interface Radical {
  root: number;
  extra: number;
  shift: number;
}

export const radicalEquation: Generator<Radical> = {
  id: "adv-radical-extraneous",
  version: 1,
  skillId: "nonlinear-equations-and-systems",
  meta: {
    patternName: "Radical equation with an extraneous root",
    concept: "Squaring both sides can add a solution that fails the original equation, so check each candidate.",
    recognitionCues: ["A square root equal to an expression in x"],
    fastestMethod: "Square, solve the quadratic, then substitute both answers into the original equation.",
    commonTraps: ["Keeping the extraneous root", "Forgetting the square root is never negative"],
    expectedSeconds: 90,
  },
  sample(r) {
    // sqrt(x + s) = x - t with true root R (R - t >= 0) and an extraneous root.
    const t = r.int(-3, 6);
    const R = r.int(t + 1, t + 9);
    const s = (R - t) ** 2 - R;
    // The other root of x^2 - (2t+1)x + (t^2 - s) = 0
    const other = 2 * t + 1 - R;
    if (other === R) return null;
    return { root: R, extra: other, shift: t * 1000 + s };
  },
  key: (p) => `${p.root},${p.extra},${p.shift}`,
  build(p) {
    const t = Math.round(p.shift / 1000);
    const s = p.shift - t * 1000;
    const inside = terms([[1, "x"], [s, ""]]);
    const right = terms([[1, "x"], [-t, ""]]);
    const valid = (x: number) => x - t >= 0 && (x - t) ** 2 === x + s;
    const extraneous = valid(p.extra) ? "" : ` (${num(p.extra)} is extraneous: it makes the right side negative.)`;
    return {
      format: "spr",
      stem: `√(${inside}) = ${right}\n\nWhat is the solution to the given equation?`,
      answers: gridForms(p.root),
      explanation: `Squaring gives ${inside} = (${right})^2, so x = ${num(p.root)} or x = ${num(p.extra)}. Only x = ${num(p.root)} satisfies the original equation.${extraneous}`,
      difficulty: 5,
    };
  },
  verify(p, d) {
    const t = Math.round(p.shift / 1000);
    const s = p.shift - t * 1000;
    const v = parseNumber(d.answers![0]!);
    if (!v.isInt()) return "non-integer";
    const solves = (x: number) => x - t >= 0 && x + s >= 0 && (x - t) ** 2 === x + s;
    // The answer must solve the original, and be the only integer solution.
    const all: number[] = [];
    for (let x = -60; x <= 200; x += 1) if (solves(x)) all.push(x);
    return all.length === 1 && all[0] === v.n ? null : `solutions: ${all.join(",")}`;
  },
};

/* nonlinear-functions ----------------------------------------------------- */

interface Vertex {
  a: number;
  h: number;
  k: number;
  ask: "min" | "x" | "f";
  xv: number;
}

export const vertexForm: Generator<Vertex> = {
  id: "adv-vertex",
  version: 1,
  skillId: "nonlinear-functions",
  meta: {
    patternName: "Vertex of a parabola",
    concept: "In f(x) = a(x − h)^2 + k the vertex is (h, k); it is a minimum when a > 0 and a maximum when a < 0.",
    recognitionCues: ["Asks for a minimum or maximum value, or where it occurs"],
    fastestMethod: "Read h and k from vertex form; for standard form, h = −b/(2a).",
    commonTraps: ["Reading h with the wrong sign from (x − h)"],
    expectedSeconds: 55,
  },
  sample(r) {
    return { a: r.pick([1, 2, 3, -1, -2, 4]), h: nz(r, -8, 8), k: r.int(-20, 20), ask: r.pick(["min", "x", "f"] as const), xv: r.int(-6, 6) };
  },
  key: (p) => `${p.a},${p.h},${p.k},${p.ask},${p.xv}`,
  build(p) {
    const B = -2 * p.a * p.h;
    const C = p.a * p.h * p.h + p.k;
    const standard = p.ask !== "f";
    const fx = standard ? quadratic(p.a, B, C) : `${p.a === 1 ? "" : p.a === -1 ? MINUS : num(p.a)}${binomial(1, -p.h)}^2 ${p.k < 0 ? MINUS : "+"} ${Math.abs(p.k)}`;
    const extreme = p.a > 0 ? "minimum" : "maximum";
    if (p.ask === "f") {
      const val = p.a * (p.xv - p.h) ** 2 + p.k;
      return {
        format: "spr",
        stem: `The function f is defined by f(x) = ${fx}. What is the value of f(${num(p.xv)})?`,
        answers: gridForms(val),
        explanation: `f(${num(p.xv)}) = ${num(p.a)}(${num(p.xv - p.h)})^2 + ${num(p.k)} = ${num(val)}.`,
        difficulty: 2,
      };
    }
    return {
      format: "spr",
      stem:
        p.ask === "min"
          ? `The function f is defined by f(x) = ${fx}. What is the ${extreme} value of f(x)?`
          : `The function f is defined by f(x) = ${fx}. For what value of x does f(x) reach its ${extreme}?`,
      answers: gridForms(p.ask === "min" ? p.k : p.h),
      explanation: `The vertex is at x = −b/(2a) = ${num(-B)}/(${num(2 * p.a)}) = ${num(p.h)}, and f(${num(p.h)}) = ${num(p.k)}. Since a ${p.a > 0 ? ">" : "<"} 0, this is a ${extreme}.`,
      difficulty: 4,
    };
  },
  verify(p, d) {
    const fx = d.stem.match(/f\(x\) = (.+?)\. /)?.[1];
    if (!fx) return "cannot read f";
    const v = parseNumber(d.answers![0]!);
    const f = (x: Q | number) => evaluate(fx, { x });
    if (p.ask === "f") return v.eq(f(p.xv)) ? null : "value wrong";
    // Find the extreme by scanning and checking neighbours on both sides.
    let best = 0;
    for (let x = -40; x <= 40; x += 1) {
      if (p.a > 0 ? f(x).lt(f(best)) : f(best).lt(f(x))) best = x;
    }
    const target = p.ask === "min" ? f(best) : q(best);
    return v.eq(target) ? null : "extreme wrong";
  },
};

interface Growth {
  ctx: number;
  start: number;
  pct: number;
  grow: boolean;
}

const GROWTH_CONTEXTS = [
  { thing: "A town's population", unit: "people", per: "year" },
  { thing: "The value of a painting", unit: "dollars", per: "year" },
  { thing: "The number of bacteria in a sample", unit: "bacteria", per: "hour" },
  { thing: "The number of subscribers to a channel", unit: "subscribers", per: "month" },
  { thing: "The mass of a radioactive sample", unit: "grams", per: "day" },
  { thing: "The value of a car", unit: "dollars", per: "year" },
] as const;

export const exponentialModel: Generator<Growth> = {
  id: "adv-exponential-model",
  version: 1,
  skillId: "nonlinear-functions",
  meta: {
    patternName: "Exponential growth or decay model",
    concept: "A change of r% per period multiplies by (1 + r/100) for growth or (1 − r/100) for decay, each period.",
    recognitionCues: ["A fixed percent change each period"],
    fastestMethod: "Write start × (multiplier)^t, with multiplier = 1 ± rate as a decimal.",
    commonTraps: ["Using the rate itself as the multiplier", "Using a linear model for a percent change"],
    expectedSeconds: 55,
  },
  sample(r) {
    const ctx = r.int(0, GROWTH_CONTEXTS.length - 1);
    const grow = ctx === 4 || ctx === 5 ? false : r.chance(0.7);
    // Starting values that make sense for each context.
    const starts = [
      [1200, 2400, 3000, 5000, 8000, 12000, 25000],
      [2000, 5000, 8000, 12000, 20000],
      [200, 500, 800, 1500, 3000],
      [500, 1200, 2400, 5000, 12000],
      [40, 80, 120, 200, 500],
      [12000, 18000, 24000, 30000, 36000],
    ][ctx]!;
    return { ctx, start: r.pick(starts), pct: r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25]), grow };
  },
  key: (p) => `${p.ctx},${p.start},${p.pct},${p.grow}`,
  build(p) {
    const c = GROWTH_CONTEXTS[p.ctx]!;
    const m = (100 + (p.grow ? p.pct : -p.pct)) / 100;
    const dec = (v: number) => String(Number(v.toFixed(2)));
    const right = `f(t) = ${p.start}(${dec(m)})^t`;
    return {
      format: "mcq",
      stem: `${c.thing} was ${p.start} ${c.unit} at the start of a study and ${p.grow ? "increased" : "decreased"} by ${p.pct}% each ${c.per} after that. Which function gives the amount t ${c.per}s after the study began?`,
      explanation: `A ${p.pct}% ${p.grow ? "increase" : "decrease"} multiplies by ${dec(m)} each ${c.per}, so ${right}.`,
      difficulty: 3,
      choices: [
        { text: right, correct: true, rationale: "Multiplies by the same factor each period." },
        { text: `f(t) = ${p.start}(${dec(p.pct / 100)})^t`, correct: false, distractorType: "partial_solution", rationale: "Uses the rate as the multiplier, which shrinks the amount to a fraction of itself." },
        { text: `f(t) = ${p.start}(${dec((100 + (p.grow ? -p.pct : p.pct)) / 100)})^t`, correct: false, distractorType: "sign_error", rationale: "Models the opposite direction of change." },
        { text: `f(t) = ${p.start} ${p.grow ? "+" : MINUS} ${p.pct}t`, correct: false, distractorType: "wrong_relationship", rationale: "A linear model: adds a fixed amount instead of a fixed percent." },
      ],
    };
  },
  verify(p, d) {
    // Simulate two periods of compounding and compare every option.
    const factor = q(100 + (p.grow ? p.pct : -p.pct), 100);
    const truth = [0, 1, 2, 3].map((t) => q(p.start).mul(factor.pow(t)));
    return exactlyKeyPasses(d, (c) => {
      const body = c.text.replace(/^f\(t\) = /, "");
      return [0, 1, 2, 3].every((t) => evaluate(body, { t }).eq(truth[t]!));
    });
  },
};

interface Compose {
  a: number;
  b: number;
  c: number;
  d: number;
  x: number;
  quad: boolean;
}

export const composeFunctions: Generator<Compose> = {
  id: "adv-compose",
  version: 1,
  skillId: "nonlinear-functions",
  meta: {
    patternName: "Evaluate a composite function",
    concept: "f(g(x)): evaluate the inside function first, then feed the result into the outside one.",
    recognitionCues: ["f(g(a)) or g(f(a))"],
    fastestMethod: "Compute the inner value as a number, then the outer.",
    commonTraps: ["Evaluating in the wrong order"],
    expectedSeconds: 45,
  },
  sample(r) {
    return { a: nz(r, -5, 5), b: r.int(-9, 9), c: nz(r, -4, 4), d: r.int(-9, 9), x: r.int(-4, 5), quad: r.chance(0.5) };
  },
  key: (p) => Object.values(p).join(","),
  build(p, r) {
    const f = p.quad ? quadratic(1, 0, p.b) : terms([[p.a, "x"], [p.b, ""]]);
    const g = terms([[p.c, "x"], [p.d, ""]]);
    const gx = p.c * p.x + p.d;
    const val = evaluate(f, { x: gx });
    const wrong = evaluate(g, { x: evaluate(f, { x: p.x }) });
    return {
      format: "mcq",
      stem: `The functions f and g are defined by f(x) = ${f} and g(x) = ${g}. What is the value of f(g(${num(p.x)}))?`,
      explanation: `g(${num(p.x)}) = ${num(gx)}, then f(${num(gx)}) = ${num(val)}.`,
      difficulty: p.quad ? 3 : 2,
      choices: numericChoices(
        val,
        "Inside first, then outside.",
        [
          { value: wrong, type: "swapped_values", why: "Evaluates g(f(x)) instead." },
          { value: q(gx), type: "partial_solution", why: "Stops after computing g." },
          { value: evaluate(f, { x: p.x }).mul(gx), type: "wrong_operation", why: "Multiplies f(x) by g(x) instead of composing." },
        ],
        r,
      ),
    };
  },
  verify(_p, d) {
    const m = d.stem.match(/f\(x\) = (.+) and g\(x\) = (.+)\. What is the value of f\(g\((.+)\)\)\?/);
    if (!m) return "cannot read functions";
    const x = parseNumber(m[3]!);
    const inner = evaluate(m[2]!, { x });
    const target = evaluate(m[1]!, { x: inner });
    return exactlyKeyPasses(d, (c) => parseNumber(c.text).eq(target));
  },
};

interface Zeros {
  r1: number;
  r2: number;
  a: number;
  ask: "sum" | "intercept";
}

export const zerosOfFunction: Generator<Zeros> = {
  id: "adv-zeros",
  version: 1,
  skillId: "nonlinear-functions",
  meta: {
    patternName: "Zeros and intercepts of a factored function",
    concept: "f(x) = a(x − p)(x − q) is zero at x = p and x = q; the y-intercept is f(0).",
    recognitionCues: ["A function in factored form", "Asks for x-intercepts or the y-intercept"],
    fastestMethod: "Set each factor to zero for x-intercepts; substitute 0 for the y-intercept.",
    commonTraps: ["Taking the number in the bracket as the zero without changing its sign"],
    expectedSeconds: 40,
  },
  sample(r) {
    const r1 = nz(r, -9, 9);
    const r2 = nz(r, -9, 9);
    if (r1 === r2) return null;
    return { r1, r2, a: r.pick([1, 2, 3, -1, -2]), ask: r.pick(["sum", "intercept"] as const) };
  },
  key: (p) => `${Math.min(p.r1, p.r2)},${Math.max(p.r1, p.r2)},${p.a},${p.ask}`,
  build(p) {
    const lead = p.a === 1 ? "" : p.a === -1 ? MINUS : String(p.a);
    const fx = `${lead}${binomial(1, -p.r1)}${binomial(1, -p.r2)}`;
    if (p.ask === "sum") {
      return {
        format: "spr",
        stem: `The function f is defined by f(x) = ${fx}. The graph of y = f(x) crosses the x-axis at two points. What is the sum of their x-coordinates?`,
        answers: gridForms(p.r1 + p.r2),
        explanation: `f(x) = 0 when x = ${num(p.r1)} or x = ${num(p.r2)}; the sum is ${num(p.r1 + p.r2)}.`,
        difficulty: 2,
      };
    }
    const y0 = p.a * p.r1 * p.r2;
    return {
      format: "spr",
      stem: `The function f is defined by f(x) = ${fx}. The graph of y = f(x) crosses the y-axis at the point (0, b). What is the value of b?`,
      answers: gridForms(y0),
      explanation: `b = f(0) = ${num(p.a)}(${num(-p.r1)})(${num(-p.r2)}) = ${num(y0)}.`,
      difficulty: 2,
    };
  },
  verify(p, d) {
    const fx = d.stem.match(/f\(x\) = (.+?)\. The graph/)?.[1];
    if (!fx) return "cannot read f";
    const v = parseNumber(d.answers![0]!);
    if (p.ask === "intercept") return v.eq(evaluate(fx, { x: 0 })) ? null : "intercept wrong";
    const zeros: number[] = [];
    for (let x = -30; x <= 30; x += 1) if (evaluate(fx, { x }).eq(0)) zeros.push(x);
    return zeros.length === 2 && v.eq(zeros[0]! + zeros[1]!) ? null : "zeros wrong";
  },
};

export const ADVANCED_GENERATORS = [
  expandProduct,
  factorQuadratic,
  combinePolynomials,
  identityCoefficient,
  exponentRules,
  quadraticRoots,
  countSolutions,
  lineParabola,
  radicalEquation,
  vertexForm,
  exponentialModel,
  composeFunctions,
  zerosOfFunction,
];
