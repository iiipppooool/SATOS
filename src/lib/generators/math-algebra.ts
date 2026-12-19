import { q, Q } from "./rational";
import { equationHolds, evaluate, parseNumber } from "./expr";
import { exactlyKeyPasses, type Draft, type Generator, type Rng } from "./core";
import { binomial, gridForms, linear, money, num, numericChoices, terms, MINUS } from "./format";

/* Shared helpers ---------------------------------------------------------- */

const nz = (r: Rng, lo: number, hi: number) => {
  let v = 0;
  while (v === 0) v = r.int(lo, hi);
  return v;
};

/** verify(): every printed option parsed and tested against the problem. */
function verifyNumeric(d: Draft, test: (v: Q) => boolean): string | null {
  if (d.format === "spr") {
    const v = parseNumber(d.answers![0]!);
    return test(v) ? null : `typed key ${d.answers![0]} fails the problem`;
  }
  return exactlyKeyPasses(d, (c) => test(parseNumber(c.text)));
}

/* linear-equations-one-variable ------------------------------------------ */

interface LinEq {
  a: number;
  b: number;
  c: number;
  d: number;
  m: number; // multiplier outside brackets, 1 = none
  p: number; // inside-bracket constant
  spr: boolean;
}

export const solveLinear: Generator<LinEq> = {
  id: "alg-solve-linear",
  version: 1,
  skillId: "linear-equations-one-variable",
  meta: {
    patternName: "Solve a linear equation",
    concept: "Collect the variable on one side, constants on the other, then divide.",
    recognitionCues: ["One variable, first power only", "Variable on both sides or inside brackets"],
    fastestMethod: "Expand any brackets, move every x-term to the side with the larger coefficient, then divide.",
    alternativeMethod: "Substitute each answer choice back into the equation.",
    commonTraps: ["Distributing to only the first term in the brackets", "Changing the sign of only one side"],
    expectedSeconds: 60,
  },
  sample(r) {
    const x = nz(r, -9, 12);
    const m = r.chance(0.5) ? r.int(2, 5) : 1;
    const p = m > 1 ? nz(r, -6, 6) : 0;
    const a = nz(r, 1, 7);
    const c = nz(r, -4, 9);
    if (m * a === c) return null;
    const b = r.int(-15, 15);
    // m(ax + p) + b = cx + d  with solution x
    const d = m * (a * x + p) + b - c * x;
    return { a, b, c, d, m, p, spr: r.chance(0.3) };
  },
  key: (p) => `${p.a},${p.b},${p.c},${p.d},${p.m},${p.p},${p.spr}`,
  build(p, r) {
    const lhs =
      p.m > 1
        ? terms([[p.m, binomial(p.a, p.p)], [p.b, ""]])
        : linear(p.a, p.b);
    const rhs = linear(p.c, p.d);
    const x = q(p.d - p.b - p.m * p.p, p.m * p.a - p.c);
    const steps =
      p.m > 1
        ? `Distribute: ${linear(p.m * p.a, p.m * p.p + p.b)} = ${rhs}. `
        : "";
    const explanation = `${steps}Collect x-terms: ${num(p.m * p.a - p.c)}x = ${num(p.d - p.b - p.m * p.p)}, so x = ${num(x)}.`;
    const draft: Draft = {
      format: p.spr ? "spr" : "mcq",
      stem: `${lhs} = ${rhs}\n\nWhat value of x is the solution to the given equation?`,
      explanation,
      difficulty: p.m > 1 ? (Math.abs(p.c) > 1 ? 4 : 3) : 2,
    };
    if (p.spr) {
      draft.answers = gridForms(x);
    } else {
      draft.choices = numericChoices(
        x,
        "Solving gives this value, and it makes both sides equal.",
        [
          {
            value: q(p.d - p.b - p.p, p.m * p.a - p.c),
            type: "partial_solution",
            why: "Multiplies only the x-term by the number outside the brackets.",
          },
          {
            value: q(p.d + p.b - p.m * p.p, p.m * p.a - p.c),
            type: "sign_error",
            why: "Moves the constant across without changing its sign.",
          },
          {
            value: q(p.d - p.b - p.m * p.p, p.m * p.a + p.c),
            type: "sign_error",
            why: "Adds the x-coefficients instead of subtracting them.",
          },
        ],
        r,
      );
    }
    return draft;
  },
  verify(p, d) {
    const eq = d.stem.split("\n")[0]!;
    return verifyNumeric(d, (v) => equationHolds(eq, { x: v }));
  },
};

interface FlatFee {
  ctx: number;
  fee: number;
  rate: number;
  units: number;
  spr: boolean;
}

const FEE_CONTEXTS = [
  { who: "An electrician", fee: "a call-out fee", unit: "hour", units: "hours", verb: "worked" },
  { who: "A bike rental shop", fee: "a fixed deposit charge", unit: "hour", units: "hours", verb: "rented the bike for" },
  { who: "A printing service", fee: "a setup fee", unit: "poster", units: "posters", verb: "printed" },
  { who: "A moving company", fee: "a booking fee", unit: "mile", units: "miles", verb: "drove" },
  { who: "A kayak tour", fee: "a park entry fee", unit: "hour", units: "hours", verb: "paddled for" },
  { who: "A dog walker", fee: "a registration fee", unit: "walk", units: "walks", verb: "completed" },
  { who: "A tutoring center", fee: "an enrollment fee", unit: "session", units: "sessions", verb: "taught" },
  { who: "A photographer", fee: "a travel fee", unit: "hour", units: "hours", verb: "photographed an event for" },
] as const;

export const flatFeeEquation: Generator<FlatFee> = {
  id: "alg-flat-fee",
  version: 1,
  skillId: "linear-equations-one-variable",
  meta: {
    patternName: "Fixed cost plus rate",
    concept: "Total = fixed amount + rate × quantity; subtract the fixed amount, then divide by the rate.",
    recognitionCues: ["A one-off fee plus a charge per unit", "Total cost given, quantity asked"],
    fastestMethod: "Subtract the fixed fee from the total and divide by the rate.",
    commonTraps: ["Dividing the whole total by the rate", "Forgetting the fixed fee entirely"],
    expectedSeconds: 50,
  },
  sample(r) {
    const rate = r.pick([4, 6, 8, 12, 15, 18, 20, 25, 30, 35, 40, 45, 55, 60, 75]);
    const fee = r.pick([10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 80, 95]);
    const units = r.int(3, 14);
    return { ctx: r.int(0, FEE_CONTEXTS.length - 1), fee, rate, units, spr: r.chance(0.4) };
  },
  key: (p) => `${p.ctx},${p.fee},${p.rate},${p.units},${p.spr}`,
  build(p, r) {
    const c = FEE_CONTEXTS[p.ctx]!;
    const total = p.fee + p.rate * p.units;
    const draft: Draft = {
      format: p.spr ? "spr" : "mcq",
      stem: `${c.who} charges ${c.fee} of ${money(p.fee)} plus ${money(p.rate)} per ${c.unit}. One customer's total charge was ${money(total)}. How many ${c.units} were charged for?`,
      explanation: `Total = ${p.fee} + ${p.rate}n. So ${total} = ${p.fee} + ${p.rate}n, giving ${p.rate}n = ${total - p.fee} and n = ${p.units}.`,
      difficulty: 2,
    };
    if (p.spr) draft.answers = gridForms(p.units);
    else
      draft.choices = numericChoices(
        q(p.units),
        "Subtracting the fee and dividing by the rate gives this.",
        [
          { value: q(Math.round(total / p.rate)), type: "partial_solution", why: "Divides the whole total by the rate, ignoring the fixed fee." },
          { value: q(Math.round((total + p.fee) / p.rate)), type: "sign_error", why: "Adds the fee instead of subtracting it." },
          { value: q(total - p.fee), type: "partial_solution", why: "Stops after subtracting the fee; this is a dollar amount, not a count." },
        ],
        r,
      );
    return draft;
  },
  verify(p, d) {
    const total = p.fee + p.rate * p.units;
    return verifyNumeric(d, (n) => q(p.fee).add(q(p.rate).mul(n)).eq(total));
  },
};

interface ExprValue {
  a: number;
  b: number;
  x: number;
  k: number;
  s: number;
}

export const expressionValue: Generator<ExprValue> = {
  id: "alg-expression-value",
  version: 1,
  skillId: "linear-equations-one-variable",
  meta: {
    patternName: "Value of an expression without solving",
    concept: "If the asked expression is a multiple of the given one, scale the equation instead of solving it.",
    recognitionCues: ["Asks for the value of an expression like 6x + 10, not x itself"],
    fastestMethod: "Notice the asked expression is k times the given left side plus a constant, and scale.",
    alternativeMethod: "Solve for x, then substitute.",
    commonTraps: ["Giving the value of x instead of the expression"],
    expectedSeconds: 45,
  },
  sample(r) {
    const a = r.int(2, 9);
    const b = nz(r, -12, 12);
    const x = nz(r, -6, 9);
    const k = r.int(2, 4);
    const s = r.int(-8, 8);
    return { a, b, x, k, s };
  },
  key: (p) => `${p.a},${p.b},${p.x},${p.k},${p.s}`,
  build(p, r) {
    const rhs = p.a * p.x + p.b;
    const asked = terms([[p.k * p.a, "x"], [p.k * p.b + p.s, ""]]);
    const value = q(p.k * rhs + p.s);
    return {
      format: "mcq",
      stem: `If ${linear(p.a, p.b)} = ${num(rhs)}, what is the value of ${asked}?`,
      explanation: `${asked} = ${p.k}(${linear(p.a, p.b)})${p.s === 0 ? "" : ` ${p.s < 0 ? MINUS : "+"} ${Math.abs(p.s)}`} = ${p.k}(${num(rhs)})${p.s === 0 ? "" : ` ${p.s < 0 ? MINUS : "+"} ${Math.abs(p.s)}`} = ${num(value)}.`,
      difficulty: 3,
      choices: numericChoices(
        value,
        "Scaling the given equation gives this directly.",
        [
          { value: q(p.x), type: "partial_solution", why: "This is x, not the value of the expression." },
          { value: q(p.k * rhs), type: "partial_solution", why: "Scales the equation but forgets the extra constant." },
          { value: q(rhs + p.s), type: "wrong_operation", why: "Adds the constant but does not scale by the multiplier." },
        ],
        r,
      ),
    };
  },
  verify(p, d) {
    const x = q(p.x);
    if (!evaluate(linear(p.a, p.b), { x }).eq(p.a * p.x + p.b)) return "given equation inconsistent";
    const asked = d.stem.match(/value of (.+)\?$/)?.[1];
    if (!asked) return "cannot read the asked expression";
    const target = evaluate(asked, { x });
    return exactlyKeyPasses(d, (c) => parseNumber(c.text).eq(target));
  },
};

interface NoSolution {
  a: number;
  b: number;
  c: number;
  infinite: boolean;
}

export const noSolutionK: Generator<NoSolution> = {
  id: "alg-no-solution-k",
  version: 1,
  skillId: "linear-equations-one-variable",
  meta: {
    patternName: "No solution / infinitely many solutions",
    concept: "A linear equation has no solution when the x-coefficients match but the constants differ, and infinitely many when both match.",
    recognitionCues: ["Asks for a constant that makes the equation have no solution or infinitely many"],
    fastestMethod: "Simplify both sides to ax + b form and compare coefficients.",
    commonTraps: ["Making the constants equal when the question asks for no solution"],
    expectedSeconds: 70,
  },
  sample(r) {
    const a = nz(r, 2, 9);
    const b = nz(r, -10, 10);
    const c = nz(r, 2, 4);
    return { a, b, c, infinite: r.chance(0.4) };
  },
  key: (p) => `${p.a},${p.b},${p.c},${p.infinite}`,
  build(p) {
    // c(ax + b) = k x + m ; ask for k (no solution) or k,m via infinite
    const lhs = `${p.c}${binomial(p.a, p.b)}`;
    if (p.infinite) {
      const k = p.c * p.a;
      const m = p.c * p.b;
      return {
        format: "spr",
        stem: `${lhs} = ${k}x + w\n\nIn the given equation, w is a constant. If the equation has infinitely many solutions, what is the value of w?`,
        answers: gridForms(m),
        explanation: `The left side is ${linear(k, m)}. Infinitely many solutions means both sides are identical, so w = ${num(m)}.`,
        difficulty: 4,
      };
    }
    const k = p.c * p.a;
    return {
      format: "spr",
      stem: `${lhs} = kx + ${Math.abs(p.c * p.b) + 3}\n\nIn the given equation, k is a constant. If the equation has no solution, what is the value of k?`,
      answers: gridForms(k),
      explanation: `The left side is ${linear(k, p.c * p.b)}. No solution means the x-coefficients match while the constants differ, so k = ${k}.`,
      difficulty: 5,
    };
  },
  verify(p, d) {
    const eq = d.stem.split("\n")[0]!;
    const given = parseNumber(d.answers![0]!);
    const symbol = p.infinite ? "w" : "k";
    // Independent check: treat LHS − RHS as a linear function of x and read
    // its slope and intercept by evaluation at two points.
    const [lhs, rhs] = eq.split("=");
    const g = (x: number) =>
      evaluate(lhs!, { x, [symbol]: given }).sub(evaluate(rhs!, { x, [symbol]: given }));
    const slope = g(1).sub(g(0));
    const intercept = g(0);
    if (p.infinite) return slope.eq(0) && intercept.eq(0) ? null : "not an identity";
    return slope.eq(0) && !intercept.eq(0) ? null : "equation has a solution";
  },
};

/* linear-equations-two-variables ----------------------------------------- */

interface TwoVarPoint {
  a: number;
  b: number;
  x: number;
  y: number;
  askY: boolean;
}

export const twoVarSubstitute: Generator<TwoVarPoint> = {
  id: "alg-two-var-substitute",
  version: 1,
  skillId: "linear-equations-two-variables",
  meta: {
    patternName: "Point on a linear equation",
    concept: "A point lies on the line when its coordinates make the equation true.",
    recognitionCues: ["ax + by = c with one coordinate given"],
    fastestMethod: "Substitute the known coordinate and solve for the other.",
    commonTraps: ["Substituting the value for the wrong variable"],
    expectedSeconds: 45,
  },
  sample(r) {
    const a = nz(r, -8, 8);
    const b = nz(r, -8, 8);
    return { a, b, x: r.int(-6, 9), y: r.int(-6, 9), askY: r.chance(0.5) };
  },
  key: (p) => `${p.a},${p.b},${p.x},${p.y},${p.askY}`,
  build(p, r) {
    const c = p.a * p.x + p.b * p.y;
    const eq = `${terms([[p.a, "x"], [p.b, "y"]])} = ${num(c)}`;
    const given = p.askY ? `x = ${num(p.x)}` : `y = ${num(p.y)}`;
    const target = p.askY ? q(p.y) : q(p.x);
    const swap = p.askY ? q(c - p.b * p.x, p.a) : q(c - p.a * p.y, p.b);
    return {
      format: "mcq",
      stem: `The point (x, y) lies on the graph of ${eq}. If ${given}, what is the value of ${p.askY ? "y" : "x"}?`,
      explanation: `Substitute ${given}: ${p.askY ? terms([[p.a * p.x, ""], [p.b, "y"]]) : terms([[p.a, "x"], [p.b * p.y, ""]])} = ${num(c)}, so ${p.askY ? "y" : "x"} = ${num(target)}.`,
      difficulty: 2,
      choices: numericChoices(
        target,
        "Substituting and solving gives this.",
        [
          { value: swap, type: "swapped_values", why: "Substitutes the given value for the wrong variable." },
          { value: q(c), type: "partial_solution", why: "This is the constant on the right, not the coordinate." },
          { value: target.neg(), type: "sign_error", why: "Sign slip when moving the term across." },
        ],
        r,
      ),
    };
  },
  verify(p, d) {
    const eq = d.stem.match(/graph of (.+?)\. If/)?.[1];
    if (!eq) return "cannot read equation";
    return exactlyKeyPasses(d, (ch) => {
      const v = parseNumber(ch.text);
      return equationHolds(eq, p.askY ? { x: p.x, y: v } : { x: v, y: p.y });
    });
  },
};

interface TicketModel {
  ctx: number;
  pa: number;
  pb: number;
  na: number;
  nb: number;
}

const TICKET_CONTEXTS = [
  { place: "A theater", a: "adult tickets", b: "student tickets", va: "a", vb: "s" },
  { place: "A bakery", a: "loaves of bread", b: "muffins", va: "b", vb: "m" },
  { place: "A school fundraiser", a: "T-shirts", b: "water bottles", va: "t", vb: "w" },
  { place: "A garden center", a: "large pots", b: "small pots", va: "p", vb: "q" },
  { place: "A museum", a: "guided tours", b: "audio guides", va: "g", vb: "h" },
  { place: "A farm stand", a: "baskets of peaches", b: "jars of honey", va: "p", vb: "h" },
] as const;

export const ticketEquation: Generator<TicketModel> = {
  id: "alg-two-item-equation",
  version: 1,
  skillId: "linear-equations-two-variables",
  meta: {
    patternName: "Write a two-variable equation from a context",
    concept: "Each item's price times its count, summed, equals the total.",
    recognitionCues: ["Two kinds of item, two prices, one total"],
    fastestMethod: "Pair each price with its own variable, then check with one plausible combination.",
    commonTraps: ["Pairing each price with the other item's variable"],
    expectedSeconds: 55,
  },
  sample(r) {
    const pa = r.int(3, 30);
    const pb = r.int(2, 25);
    if (pa === pb) return null;
    return { ctx: r.int(0, TICKET_CONTEXTS.length - 1), pa, pb, na: r.int(5, 60), nb: r.int(5, 60) };
  },
  key: (p) => `${p.ctx},${p.pa},${p.pb},${p.na},${p.nb}`,
  build(p) {
    const c = TICKET_CONTEXTS[p.ctx]!;
    const total = p.pa * p.na + p.pb * p.nb;
    const eq = (x: number, y: number, t: number) => `${x}${c.va} + ${y}${c.vb} = ${t}`;
    return {
      format: "mcq",
      stem: `${c.place} sells ${c.a} for ${money(p.pa)} each and ${c.b} for ${money(p.pb)} each. One day it took in ${money(total)} from these sales. Which equation represents this situation, where ${c.va} is the number of ${c.a} and ${c.vb} is the number of ${c.b} sold?`,
      explanation: `Revenue from ${c.a} is ${p.pa}${c.va} and from ${c.b} is ${p.pb}${c.vb}; together they total ${total}.`,
      difficulty: 2,
      choices: [
        { text: eq(p.pa, p.pb, total), correct: true, rationale: "Each price is paired with its own item count." },
        { text: eq(p.pb, p.pa, total), correct: false, distractorType: "swapped_values", rationale: "Pairs each price with the other item's count." },
        { text: `${c.va} + ${c.vb} = ${total}`, correct: false, distractorType: "partial_solution", rationale: "Counts items instead of dollars." },
        { text: `${p.pa + p.pb}(${c.va} + ${c.vb}) = ${total}`, correct: false, distractorType: "wrong_operation", rationale: "Charges both prices for every item sold." },
      ],
    };
  },
  verify(p, d) {
    const c = TICKET_CONTEXTS[p.ctx]!;
    const total = p.pa * p.na + p.pb * p.nb;
    // Independent: simulate other sales mixes that take in the same total
    // and require the key to accept all of them; distractors must reject the
    // true mix.
    const mixes: Array<[number, number]> = [[p.na, p.nb]];
    for (let k = 1; mixes.length < 3 && k < 40; k += 1) {
      const na = p.na + k * p.pb;
      const nb = p.nb - k * p.pa;
      if (nb >= 0) mixes.push([na, nb]);
      const na2 = p.na - k * p.pb;
      const nb2 = p.nb + k * p.pa;
      if (na2 >= 0) mixes.push([na2, nb2]);
    }
    return exactlyKeyPasses(d, (ch) =>
      mixes.every(([a, b]) => a * p.pa + b * p.pb === total && equationHolds(ch.text, { [c.va]: a, [c.vb]: b })),
    );
  },
};

/* linear-functions -------------------------------------------------------- */

interface Slope {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ask: "slope" | "equation" | "value";
  xv: number;
}

export const slopeTwoPoints: Generator<Slope> = {
  id: "alg-line-two-points",
  version: 1,
  skillId: "linear-functions",
  meta: {
    patternName: "Line through two points",
    concept: "Slope is change in y over change in x; then use one point to find the intercept.",
    recognitionCues: ["Two points on a line, or two input-output pairs of a linear function"],
    fastestMethod: "Compute (y2 − y1)/(x2 − x1), then substitute one point into y = mx + b.",
    commonTraps: ["Dividing change in x by change in y", "Subtracting coordinates in mismatched order"],
    expectedSeconds: 70,
  },
  sample(r) {
    const x1 = r.int(-6, 6);
    const x2 = r.int(-6, 8);
    if (x1 === x2) return null;
    const y1 = r.int(-9, 9);
    const y2 = r.int(-9, 9);
    if (y1 === y2) return null;
    const ask = r.pick(["slope", "equation", "value"] as const);
    return { x1, y1, x2, y2, ask, xv: r.int(-5, 10) };
  },
  key: (p) => `${p.x1},${p.y1},${p.x2},${p.y2},${p.ask},${p.xv}`,
  build(p) {
    const m = q(p.y2 - p.y1, p.x2 - p.x1);
    const b = q(p.y1).sub(m.mul(p.x1));
    const pts = `(${num(p.x1)}, ${num(p.y1)}) and (${num(p.x2)}, ${num(p.y2)})`;
    if (p.ask === "slope") {
      return {
        format: "spr",
        stem: `A line in the xy-plane passes through the points ${pts}. What is the slope of the line?`,
        answers: gridForms(m),
        explanation: `Slope = (${num(p.y2)} ${MINUS} ${num(p.y1)}) / (${num(p.x2)} ${MINUS} ${num(p.x1)}) = ${num(m)}.`,
        difficulty: 2,
      };
    }
    if (p.ask === "value") {
      const val = m.mul(p.xv).add(b);
      return {
        format: "spr",
        stem: `For the linear function f, f(${num(p.x1)}) = ${num(p.y1)} and f(${num(p.x2)}) = ${num(p.y2)}. What is the value of f(${num(p.xv)})?`,
        answers: gridForms(val),
        explanation: `Slope = ${num(m)}, so f(x) = ${linear(m, b)}. Then f(${num(p.xv)}) = ${num(val)}.`,
        difficulty: m.isInt() ? 3 : 4,
      };
    }
    const right = `y = ${linear(m, b)}`;
    const inv = q(p.x2 - p.x1, p.y2 - p.y1);
    return {
      format: "mcq",
      stem: `Which equation defines the line that passes through the points ${pts} in the xy-plane?`,
      explanation: `Slope = ${num(m)}. Substituting (${num(p.x1)}, ${num(p.y1)}) gives b = ${num(b)}, so ${right}.`,
      difficulty: m.isInt() ? 3 : 4,
      choices: [
        { text: right, correct: true, rationale: "Both points satisfy this equation." },
        { text: `y = ${linear(inv, q(p.y1).sub(inv.mul(p.x1)))}`, correct: false, distractorType: "reciprocal", rationale: "Uses run over rise for the slope." },
        { text: `y = ${linear(m, b.neg())}`, correct: false, distractorType: "sign_error", rationale: "Sign error when solving for the intercept." },
        { text: `y = ${linear(m.neg(), q(p.y1).add(m.mul(p.x1)))}`, correct: false, distractorType: "sign_error", rationale: "Subtracts the coordinates in mismatched order, flipping the slope's sign." },
      ],
    };
  },
  verify(p, d) {
    if (p.ask === "equation") {
      return exactlyKeyPasses(
        d,
        (c) => equationHolds(c.text, { x: p.x1, y: p.y1 }) && equationHolds(c.text, { x: p.x2, y: p.y2 }),
      );
    }
    const v = parseNumber(d.answers![0]!);
    if (p.ask === "slope") return v.mul(p.x2 - p.x1).eq(p.y2 - p.y1) ? null : "slope wrong";
    // value: the three points must be collinear.
    const lhs = v.sub(p.y1).mul(p.x2 - p.x1);
    const rhs = q(p.y2 - p.y1).mul(p.xv - p.x1);
    return lhs.eq(rhs) ? null : "value not on the line";
  },
};

interface RateModel {
  ctx: number;
  start: number;
  rate: number;
  asks: "rate" | "start" | "when";
  target: number;
}

const RATE_CONTEXTS = [
  { thing: "A water tank", unit: "gallons", tunit: "minute", verb: "is being filled", sign: 1 },
  { thing: "A candle", unit: "centimeters tall", tunit: "hour", verb: "burns down", sign: -1 },
  { thing: "A savings account balance", unit: "dollars", tunit: "week", verb: "grows by a fixed deposit", sign: 1 },
  { thing: "A phone battery", unit: "percent charged", tunit: "hour", verb: "drains", sign: -1 },
  { thing: "A seedling", unit: "millimeters tall", tunit: "day", verb: "grows", sign: 1 },
  { thing: "A reservoir", unit: "million liters", tunit: "day", verb: "is drawn down", sign: -1 },
] as const;

export const linearModel: Generator<RateModel> = {
  id: "alg-linear-model",
  version: 1,
  skillId: "linear-functions",
  meta: {
    patternName: "Interpret and use a linear model",
    concept: "In f(t) = a + bt, a is the starting amount and b the change per unit of t.",
    recognitionCues: ["A quantity changing by the same amount each unit of time"],
    fastestMethod: "Identify the starting value and the rate, then write or solve a + bt.",
    commonTraps: ["Mixing up the starting value and the rate", "Ignoring that the quantity is decreasing"],
    expectedSeconds: 60,
  },
  sample(r) {
    const ctx = r.int(0, RATE_CONTEXTS.length - 1);
    const c = RATE_CONTEXTS[ctx]!;
    const rate = r.int(2, 15);
    const start = c.sign > 0 ? r.int(5, 120) : rate * r.int(6, 20) + r.int(0, 10);
    const asks = r.pick(["rate", "start", "when"] as const);
    const t = r.int(2, 5);
    const target = start + c.sign * rate * t;
    return { ctx, start, rate, asks, target };
  },
  key: (p) => `${p.ctx},${p.start},${p.rate},${p.asks},${p.target}`,
  build(p, r) {
    const c = RATE_CONTEXTS[p.ctx]!;
    const signed = c.sign * p.rate;
    const f = `f(t) = ${linear(signed, p.start, "t")}`;
    const model = `${c.thing} ${c.verb}. The function ${f} gives the amount, in ${c.unit}, t ${c.tunit}s after a measurement began.`;
    if (p.asks === "when") {
      const t = (p.target - p.start) / signed;
      return {
        format: "spr",
        stem: `${model} After how many ${c.tunit}s will the amount be ${p.target} ${c.unit}?`,
        answers: gridForms(t),
        explanation: `Set ${linear(signed, p.start, "t")} = ${p.target}: ${num(signed)}t = ${num(p.target - p.start)}, so t = ${t}.`,
        difficulty: 3,
      };
    }
    const options =
      p.asks === "rate"
        ? {
            stem: `${model} What is the best interpretation of ${p.rate} in this context?`,
            right: `The amount ${c.sign > 0 ? "increases" : "decreases"} by ${p.rate} ${c.unit} each ${c.tunit}.`,
          }
        : {
            stem: `${model} What is the best interpretation of ${p.start} in this context?`,
            right: `The amount was ${p.start} ${c.unit} when the measurement began.`,
          };
    const pool = [
      { role: "rate", text: `The amount ${c.sign > 0 ? "increases" : "decreases"} by ${p.rate} ${c.unit} each ${c.tunit}.` },
      { role: "start", text: `The amount was ${p.start} ${c.unit} when the measurement began.` },
      { role: "total", text: `The amount ${c.sign > 0 ? "increases" : "decreases"} by ${p.start} ${c.unit} each ${c.tunit}.` },
      { role: "time", text: `The measurement lasted ${p.rate} ${c.tunit}s.` },
      { role: "final", text: `The amount will be ${p.start} ${c.unit} after ${p.rate} ${c.tunit}s.` },
    ];
    const wrong = r.shuffle(pool.filter((o) => o.role !== p.asks)).slice(0, 3);
    return {
      format: "mcq",
      stem: options.stem,
      explanation:
        p.asks === "rate"
          ? `${p.rate} multiplies t, so it is the change per ${c.tunit}.`
          : `${p.start} is f(0), the amount at t = 0.`,
      difficulty: 2,
      choices: [
        { text: options.right, correct: true, rationale: "Matches the role of this number in the function." },
        ...wrong.map((w) => ({
          text: w.text,
          correct: false,
          distractorType: "wrong_relationship",
          rationale: "Gives this number the role of a different part of the function.",
        })),
      ],
    };
  },
  verify(p, d) {
    const c = RATE_CONTEXTS[p.ctx]!;
    const signed = c.sign * p.rate;
    if (p.asks === "when") {
      const t = parseNumber(d.answers![0]!);
      return q(p.start).add(t.mul(signed)).eq(p.target) ? null : "wrong time";
    }
    // Interpretation items are verified by role: the key must be the option
    // built for the asked coefficient, and that coefficient must actually
    // occupy that role in the printed function.
    const printed = d.stem.match(/f\(t\) = (.+?) gives/)?.[1];
    if (!printed) return "cannot read function";
    if (!evaluate(printed, { t: 0 }).eq(p.start)) return "start is not f(0)";
    if (!evaluate(printed, { t: 1 }).sub(evaluate(printed, { t: 0 })).eq(signed)) return "rate is not the slope";
    return exactlyKeyPasses(d, (ch) =>
      p.asks === "rate"
        ? ch.text.includes(`by ${p.rate} `) && ch.text.includes("each")
        : ch.text.includes(`was ${p.start} `),
    );
  },
};

interface Perp {
  a: number;
  b: number;
  c: number;
  kind: "parallel" | "perpendicular";
}

export const parallelPerp: Generator<Perp> = {
  id: "alg-parallel-perpendicular",
  version: 1,
  skillId: "linear-functions",
  meta: {
    patternName: "Parallel and perpendicular slopes",
    concept: "Parallel lines share a slope; perpendicular slopes multiply to −1.",
    recognitionCues: ["Line given in standard form ax + by = c", "Asks for the slope of a parallel or perpendicular line"],
    fastestMethod: "The slope of ax + by = c is −a/b. Keep it for parallel; take the negative reciprocal for perpendicular.",
    commonTraps: ["Reading a as the slope", "Taking the reciprocal without changing the sign"],
    expectedSeconds: 60,
  },
  sample(r) {
    const a = nz(r, -9, 9);
    const b = nz(r, -9, 9);
    return { a, b, c: r.int(-20, 20), kind: r.pick(["parallel", "perpendicular"] as const) };
  },
  key: (p) => `${p.a},${p.b},${p.c},${p.kind}`,
  build(p) {
    const m = q(-p.a, p.b);
    const ans = p.kind === "parallel" ? m : q(-1).div(m);
    return {
      format: "spr",
      stem: `Line k is defined by ${terms([[p.a, "x"], [p.b, "y"]])} = ${num(p.c)}. Line j is ${p.kind} to line k in the xy-plane. What is the slope of line j?`,
      answers: gridForms(ans),
      explanation: `Solving for y, line k has slope ${num(m)}. ${p.kind === "parallel" ? "A parallel line has the same slope" : "A perpendicular line has the negative reciprocal slope"}: ${num(ans)}.`,
      difficulty: p.kind === "parallel" ? 3 : 4,
    };
  },
  verify(p, d) {
    const s = parseNumber(d.answers![0]!);
    // Independent: take two points on line k and compare directions.
    const eq = d.stem.match(/defined by (.+?)\. Line j/)?.[1];
    if (!eq) return "cannot read line";
    const yAt = (x: number) => q(p.c - p.a * x, p.b);
    if (!equationHolds(eq, { x: 0, y: yAt(0) }) || !equationHolds(eq, { x: 6, y: yAt(6) })) return "line misprinted";
    const mk = yAt(6).sub(yAt(0)).div(6);
    if (p.kind === "parallel") return s.eq(mk) ? null : "not parallel";
    return s.mul(mk).eq(-1) ? null : "not perpendicular";
  },
};

/* systems-two-linear-equations ------------------------------------------- */

interface System {
  a1: number;
  b1: number;
  a2: number;
  b2: number;
  x: number;
  y: number;
  ask: "x" | "y" | "x+y" | "x-y";
  spr: boolean;
}

export const solveSystem: Generator<System> = {
  id: "alg-solve-system",
  version: 1,
  skillId: "systems-two-linear-equations",
  meta: {
    patternName: "Solve a system of two linear equations",
    concept: "Eliminate one variable by adding or subtracting suitable multiples of the equations.",
    recognitionCues: ["Two equations, two variables", "Asks for x, y or a combination"],
    fastestMethod: "If the asked combination appears by adding or subtracting the equations, do that; otherwise eliminate.",
    alternativeMethod: "Substitute: solve one equation for a variable and replace it in the other.",
    commonTraps: ["Answering with x when y is asked", "Sign errors when subtracting equations"],
    expectedSeconds: 80,
  },
  sample(r) {
    const a1 = nz(r, -6, 6);
    const b1 = nz(r, -6, 6);
    const a2 = nz(r, -6, 6);
    const b2 = nz(r, -6, 6);
    if (a1 * b2 - a2 * b1 === 0) return null;
    return {
      a1,
      b1,
      a2,
      b2,
      x: r.int(-8, 9),
      y: r.int(-8, 9),
      ask: r.pick(["x", "y", "x+y", "x-y"] as const),
      spr: r.chance(0.4),
    };
  },
  key: (p) => `${p.a1},${p.b1},${p.a2},${p.b2},${p.x},${p.y},${p.ask},${p.spr}`,
  build(p, r) {
    const c1 = p.a1 * p.x + p.b1 * p.y;
    const c2 = p.a2 * p.x + p.b2 * p.y;
    const e1 = `${terms([[p.a1, "x"], [p.b1, "y"]])} = ${num(c1)}`;
    const e2 = `${terms([[p.a2, "x"], [p.b2, "y"]])} = ${num(c2)}`;
    const value =
      p.ask === "x" ? p.x : p.ask === "y" ? p.y : p.ask === "x+y" ? p.x + p.y : p.x - p.y;
    const askText = p.ask === "x+y" ? "x + y" : p.ask === "x-y" ? `x ${MINUS} y` : p.ask;
    const draft: Draft = {
      format: p.spr ? "spr" : "mcq",
      stem: `${e1}\n${e2}\n\nThe solution to the given system of equations is (x, y). What is the value of ${askText}?`,
      explanation: `Solving the system gives x = ${num(p.x)} and y = ${num(p.y)}, so ${askText} = ${num(value)}.`,
      difficulty: p.ask.length > 1 ? 3 : Math.abs(p.a1) === 1 || Math.abs(p.b1) === 1 ? 2 : 3,
    };
    if (p.spr) draft.answers = gridForms(value);
    else
      draft.choices = numericChoices(
        q(value),
        "This is the asked quantity at the system's solution.",
        [
          { value: q(p.ask === "y" ? p.x : p.y), type: "swapped_values", why: "Gives the other variable." },
          { value: q(p.ask === "x+y" ? p.x - p.y : p.x + p.y), type: "sign_error", why: "Combines the variables with the wrong sign." },
          { value: q(-value), type: "sign_error", why: "Sign slip during elimination." },
        ],
        r,
      );
    return draft;
  },
  verify(p, d) {
    const [e1, e2] = d.stem.split("\n");
    // Find the solution independently by Cramer's rule on the printed system.
    const parse = (e: string) => {
      const [lhs, rhs] = e.split("=");
      const at = (x: number, y: number) => evaluate(lhs!, { x, y });
      const c0 = at(0, 0);
      return { a: at(1, 0).sub(c0), b: at(0, 1).sub(c0), c: evaluate(rhs!).sub(c0) };
    };
    const s1 = parse(e1!);
    const s2 = parse(e2!);
    const det = s1.a.mul(s2.b).sub(s2.a.mul(s1.b));
    const x = s1.c.mul(s2.b).sub(s2.c.mul(s1.b)).div(det);
    const y = s1.a.mul(s2.c).sub(s2.a.mul(s1.c)).div(det);
    const target = p.ask === "x" ? x : p.ask === "y" ? y : p.ask === "x+y" ? x.add(y) : x.sub(y);
    return verifyNumeric(d, (v) => v.eq(target));
  },
};

interface NoSolSystem {
  a: number;
  b: number;
  m: number;
  c: number;
  infinite: boolean;
}

export const systemNoSolution: Generator<NoSolSystem> = {
  id: "alg-system-no-solution",
  version: 1,
  skillId: "systems-two-linear-equations",
  meta: {
    patternName: "Systems with no or infinitely many solutions",
    concept: "Two lines never meet when their slopes match and intercepts differ; they coincide when both match.",
    recognitionCues: ["A constant in one equation", "Asks for the value that gives no solution or infinitely many"],
    fastestMethod: "Make the coefficients proportional: the ratio of x-coefficients equals the ratio of y-coefficients.",
    commonTraps: ["Making the constants proportional too when the question asks for no solution"],
    expectedSeconds: 75,
  },
  sample(r) {
    const a = nz(r, -7, 7);
    const b = nz(r, -7, 7);
    const m = r.pick([2, 3, 4, -2, -3]);
    return { a, b, m, c: nz(r, -12, 12), infinite: r.chance(0.35) };
  },
  key: (p) => `${p.a},${p.b},${p.m},${p.c},${p.infinite}`,
  build(p) {
    const e1 = `${terms([[p.a, "x"], [p.b, "y"]])} = ${num(p.c)}`;
    const k = p.m * p.b;
    if (p.infinite) {
      return {
        format: "spr",
        stem: `${e1}\n${num(p.m * p.a)}x + ky = w\n\nIn the given system, k and w are constants. If the system has infinitely many solutions, what is the value of w?`,
        answers: gridForms(p.m * p.c),
        explanation: `The second equation must be ${p.m} times the first: k = ${num(k)} and w = ${num(p.m * p.c)}.`,
        difficulty: 5,
      };
    }
    return {
      format: "spr",
      stem: `${e1}\n${terms([[p.m * p.a, "x"]])} + ky = ${num(p.m * p.c + (p.c > 0 ? 5 : -5))}\n\nIn the given system, k is a constant. If the system has no solution, what is the value of k?`,
      answers: gridForms(k),
      explanation: `The x-coefficient is ${p.m} times the first equation's, so for parallel lines k = ${p.m}(${num(p.b)}) = ${num(k)}. The constants are not in the same ratio, so the lines never meet.`,
      difficulty: 5,
    };
  },
  verify(p, d) {
    const v = parseNumber(d.answers![0]!);
    const lines = d.stem.split("\n");
    const k = p.infinite ? q(p.m * p.b) : v;
    const vars = (x: number, y: number) => ({ x, y, k, w: v });
    // Check on points of line 1: infinitely many means all satisfy line 2;
    // no solution means none do (and the slopes match).
    const pts = [-4, 0, 3, 8].map((x) => [x, q(p.c - p.a * x, p.b)] as const);
    const on2 = pts.map(([x, y]) => equationHolds(lines[1]!, { ...vars(0, 0), x, y }));
    if (p.infinite) return on2.every(Boolean) ? null : "lines do not coincide";
    if (on2.some(Boolean)) return "lines intersect";
    // Slopes equal: check direction of line 2 at the given k.
    const lhs2 = lines[1]!.split("=")[0]!;
    const a2 = evaluate(lhs2, { x: 1, y: 0, k }).sub(evaluate(lhs2, { x: 0, y: 0, k }));
    const b2 = evaluate(lhs2, { x: 0, y: 1, k }).sub(evaluate(lhs2, { x: 0, y: 0, k }));
    return a2.mul(p.b).eq(b2.mul(p.a)) ? null : "slopes differ";
  },
};

interface SystemWord {
  ctx: number;
  pa: number;
  pb: number;
  na: number;
  nb: number;
  ask: "a" | "b";
}

export const systemWord: Generator<SystemWord> = {
  id: "alg-system-word",
  version: 1,
  skillId: "systems-two-linear-equations",
  meta: {
    patternName: "Two equations from a context",
    concept: "One equation counts the items, the other counts the money.",
    recognitionCues: ["A total number of items and a total value"],
    fastestMethod: "Write a count equation and a value equation, then eliminate.",
    commonTraps: ["Answering with the other item's count"],
    expectedSeconds: 90,
  },
  sample(r) {
    const pa = r.int(3, 20);
    const pb = r.int(2, 18);
    if (pa === pb) return null;
    return { ctx: r.int(0, TICKET_CONTEXTS.length - 1), pa, pb, na: r.int(4, 45), nb: r.int(4, 45), ask: r.pick(["a", "b"] as const) };
  },
  key: (p) => `${p.ctx},${p.pa},${p.pb},${p.na},${p.nb},${p.ask}`,
  build(p) {
    const c = TICKET_CONTEXTS[p.ctx]!;
    const n = p.na + p.nb;
    const total = p.pa * p.na + p.pb * p.nb;
    const askName = p.ask === "a" ? c.a : c.b;
    const ans = p.ask === "a" ? p.na : p.nb;
    return {
      format: "spr",
      stem: `${c.place} sells ${c.a} for ${money(p.pa)} each and ${c.b} for ${money(p.pb)} each. One day it sold ${n} of these items in total for ${money(total)}. How many ${askName} did it sell?`,
      answers: gridForms(ans),
      explanation: `${c.va} + ${c.vb} = ${n} and ${p.pa}${c.va} + ${p.pb}${c.vb} = ${total}. Eliminating gives ${c.va} = ${p.na} and ${c.vb} = ${p.nb}.`,
      difficulty: 3,
    };
  },
  verify(p, d) {
    const v = parseNumber(d.answers![0]!);
    const n = p.na + p.nb;
    const total = p.pa * p.na + p.pb * p.nb;
    // Brute force every split of n items.
    const solutions: Array<[number, number]> = [];
    for (let a = 0; a <= n; a += 1) if (a * p.pa + (n - a) * p.pb === total) solutions.push([a, n - a]);
    if (solutions.length !== 1) return "context does not have a unique answer";
    const [a, b] = solutions[0]!;
    return v.eq(p.ask === "a" ? a : b) ? null : "wrong count";
  },
};

/* linear-inequalities ----------------------------------------------------- */

interface Budget {
  ctx: number;
  budget: number;
  fixed: number;
  each: number;
}

const BUDGET_CONTEXTS = [
  { who: "Maya", has: "has", fixed: "a $FIXED entry fee", buy: "rides that cost $EACH each", item: "rides" },
  { who: "A club", has: "has", fixed: "a $FIXED room booking", buy: "pizzas that cost $EACH each", item: "pizzas" },
  { who: "Jonah", has: "has", fixed: "a $FIXED shipping charge", buy: "books that cost $EACH each", item: "books" },
  { who: "A teacher", has: "has", fixed: "a $FIXED delivery fee", buy: "lab kits that cost $EACH each", item: "lab kits" },
  { who: "Priya", has: "has", fixed: "a $FIXED membership fee", buy: "climbing sessions that cost $EACH each", item: "sessions" },
] as const;

export const budgetInequality: Generator<Budget> = {
  id: "alg-budget-inequality",
  version: 1,
  skillId: "linear-inequalities",
  meta: {
    patternName: "Maximum within a budget",
    concept: "Fixed cost + unit cost × n ≤ budget; the answer is the largest whole n that fits.",
    recognitionCues: ["At most, no more than, a budget", "Asks for a greatest whole number"],
    fastestMethod: "Subtract the fixed cost, divide by the unit cost, and round down.",
    commonTraps: ["Rounding up", "Ignoring the fixed cost"],
    expectedSeconds: 60,
  },
  sample(r) {
    const each = r.int(3, 24);
    const fixed = r.int(5, 40);
    const budget = fixed + each * r.int(4, 20) + r.int(1, each - 1);
    return { ctx: r.int(0, BUDGET_CONTEXTS.length - 1), budget, fixed, each };
  },
  key: (p) => `${p.ctx},${p.budget},${p.fixed},${p.each}`,
  build(p) {
    const c = BUDGET_CONTEXTS[p.ctx]!;
    const n = Math.floor((p.budget - p.fixed) / p.each);
    return {
      format: "spr",
      stem: `${c.who} ${c.has} $${p.budget} to spend. There is ${c.fixed.replace("FIXED", String(p.fixed))}, plus ${c.buy.replace("EACH", String(p.each))}. What is the greatest number of ${c.item} that can be bought without going over $${p.budget}?`,
      answers: gridForms(n),
      explanation: `${p.fixed} + ${p.each}n ≤ ${p.budget}, so n ≤ ${num(q(p.budget - p.fixed, p.each))}. The greatest whole number is ${n}.`,
      difficulty: 3,
    };
  },
  verify(p, d) {
    const n = parseNumber(d.answers![0]!);
    if (!n.isInt()) return "not whole";
    const cost = (k: number) => p.fixed + p.each * k;
    return cost(n.n) <= p.budget && cost(n.n + 1) > p.budget ? null : "not the maximum";
  },
};

interface IneqSolve {
  a: number;
  b: number;
  c: number;
  op: "<" | ">" | "≤" | "≥";
}

export const solveInequality: Generator<IneqSolve> = {
  id: "alg-solve-inequality",
  version: 1,
  skillId: "linear-inequalities",
  meta: {
    patternName: "Values that satisfy an inequality",
    concept: "Solve like an equation, but reverse the inequality when multiplying or dividing by a negative.",
    recognitionCues: ["Inequality in one variable", "Asks which value is a solution"],
    fastestMethod: "Solve for x, remembering to flip the sign for a negative divisor; or test each option.",
    commonTraps: ["Not reversing the sign after dividing by a negative"],
    expectedSeconds: 55,
  },
  sample(r) {
    const a = nz(r, -7, 7);
    return { a, b: r.int(-15, 15), c: r.int(-20, 20), op: r.pick(["<", ">", "≤", "≥"] as const) };
  },
  key: (p) => `${p.a},${p.b},${p.c},${p.op}`,
  build(p, r) {
    const bound = q(p.c - p.b, p.a);
    const holds = (x: Q) => cmp(q(p.a).mul(x).add(p.b), q(p.c), p.op);
    // Candidate integers around the boundary; one satisfies, three do not.
    const around = [-3, -2, -1, 0, 1, 2, 3].map((k) => q(Math.round(bound.valueOf()) + k));
    const yes = around.filter(holds);
    const no = around.filter((x) => !holds(x));
    if (yes.length === 0 || no.length < 3) throw new Error("not enough candidates");
    const right = r.pick(yes);
    const wrong = r.shuffle(no).slice(0, 3);
    return {
      format: "mcq",
      stem: `${linear(p.a, p.b)} ${p.op} ${num(p.c)}\n\nWhich of the following values of x satisfies the inequality?`,
      explanation: `${p.a < 0 ? `Dividing by ${num(p.a)} reverses the inequality: ` : ""}x ${p.a < 0 ? flip(p.op) : p.op} ${num(bound)}. Only ${num(right)} satisfies this.`,
      difficulty: p.a < 0 ? 3 : 2,
      choices: [
        { text: num(right), correct: true, rationale: "Substituting it makes the inequality true." },
        ...wrong.map((w) => ({
          text: num(w),
          correct: false,
          distractorType: p.a < 0 ? "sign_error" : "off_by_one",
          rationale: p.a < 0 ? "Satisfies the inequality only if the sign is not reversed, or sits on the wrong side of the boundary." : "Falls on the wrong side of the boundary.",
        })),
      ],
    };
  },
  verify(p, d) {
    const [lhs, rest] = d.stem.split(/\s[<>≤≥]\s/);
    const rhs = rest!.split("\n")[0]!;
    return exactlyKeyPasses(d, (c) =>
      cmp(evaluate(lhs!, { x: parseNumber(c.text) }), evaluate(rhs), p.op),
    );
  },
};

function cmp(a: Q, b: Q, op: string): boolean {
  switch (op) {
    case "<":
      return a.lt(b);
    case ">":
      return b.lt(a);
    case "≤":
      return a.lt(b) || a.eq(b);
    default:
      return b.lt(a) || a.eq(b);
  }
}

function flip(op: string): string {
  return { "<": ">", ">": "<", "≤": "≥", "≥": "≤" }[op] ?? op;
}

interface IneqRegion {
  m1: number;
  b1: number;
  m2: number;
  b2: number;
}

export const inequalityRegion: Generator<IneqRegion> = {
  id: "alg-inequality-region",
  version: 1,
  skillId: "linear-inequalities",
  meta: {
    patternName: "Point in a system of inequalities",
    concept: "A point is a solution when it satisfies every inequality in the system.",
    recognitionCues: ["Two inequalities in x and y", "Asks which point is a solution"],
    fastestMethod: "Test each point in both inequalities; one failure rules it out.",
    commonTraps: ["Checking only the first inequality"],
    expectedSeconds: 70,
  },
  sample(r) {
    const m1 = nz(r, -4, 4);
    const m2 = nz(r, -4, 4);
    if (m1 === m2) return null;
    return { m1, b1: r.int(-6, 6), m2, b2: r.int(-6, 6) };
  },
  key: (p) => `${p.m1},${p.b1},${p.m2},${p.b2}`,
  build(p, r) {
    const ok = (x: number, y: number) => y > p.m1 * x + p.b1 && y < p.m2 * x + p.b2;
    const pts: Array<[number, number]> = [];
    for (let x = -6; x <= 6; x += 1) for (let y = -12; y <= 12; y += 1) pts.push([x, y]);
    const yes = pts.filter(([x, y]) => ok(x, y));
    // Wrong points that satisfy exactly one inequality are the useful traps.
    const half = pts.filter(([x, y]) => (y > p.m1 * x + p.b1) !== (y < p.m2 * x + p.b2));
    if (yes.length === 0 || half.length < 3) throw new Error("region too small");
    const right = r.pick(yes);
    const wrong = r.shuffle(half).slice(0, 3);
    const fmt = ([x, y]: [number, number]) => `(${num(x)}, ${num(y)})`;
    return {
      format: "mcq",
      stem: `y > ${linear(p.m1, p.b1)}\ny < ${linear(p.m2, p.b2)}\n\nWhich point (x, y) is a solution to the given system of inequalities in the xy-plane?`,
      explanation: `Substitute each point into both inequalities. ${fmt(right)} satisfies both; each other point fails one of them.`,
      difficulty: 3,
      choices: [
        { text: fmt(right), correct: true, rationale: "Satisfies both inequalities." },
        ...wrong.map((w) => ({
          text: fmt(w),
          correct: false,
          distractorType: "partial_solution",
          rationale: "Satisfies one inequality but not the other.",
        })),
      ],
    };
  },
  verify(p, d) {
    const [l1, l2] = d.stem.split("\n");
    const rhs1 = l1!.replace(/^y > /, "");
    const rhs2 = l2!.replace(/^y < /, "");
    return exactlyKeyPasses(d, (c) => {
      const m = c.text.replace(/[−]/g, "-").match(/\((-?\d+), (-?\d+)\)/);
      if (!m) return false;
      const x = Number(m[1]);
      const y = q(Number(m[2]));
      return evaluate(rhs1, { x }).lt(y) && y.lt(evaluate(rhs2, { x }));
    });
  },
};

export const ALGEBRA_GENERATORS = [
  solveLinear,
  flatFeeEquation,
  expressionValue,
  noSolutionK,
  twoVarSubstitute,
  ticketEquation,
  slopeTwoPoints,
  linearModel,
  parallelPerp,
  solveSystem,
  systemNoSolution,
  systemWord,
  budgetInequality,
  solveInequality,
  inequalityRegion,
];
