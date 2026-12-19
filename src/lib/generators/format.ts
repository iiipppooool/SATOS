import { Q } from "./rational";
import type { DraftChoice, Rng } from "./core";

/** Typographic minus, as printed on the test. The evaluator reads it back. */
export const MINUS = "−";

export function num(v: Q | number): string {
  const x = Q.of(v);
  const s = x.toString();
  return s.startsWith("-") ? MINUS + s.slice(1) : s;
}

/** Plain ASCII, for grid-in answers a student types. */
export function gridAnswer(v: Q | number): string {
  return Q.of(v).toString();
}

/**
 * Accepted grid-in forms, following the real test's rules: the fraction, and
 * a decimal that fills the grid (5 characters, 6 with a minus sign), either
 * rounded or truncated. A shorter decimal like 0.81 for 47/58 is not accepted
 * on the real test, so it is not accepted here either.
 */
export function gridForms(v: Q | number): string[] {
  const x = Q.of(v);
  const forms = [x.toString()];
  if (x.isInt()) return forms;
  const value = x.valueOf();
  const neg = value < 0;
  const abs = Math.abs(value);
  const room = 5; // characters available after any minus sign
  const intDigits = abs >= 1 ? String(Math.trunc(abs)).length : 0;
  const places = room - intDigits - 1; // one character for the point
  if (places < 1) return forms;
  for (const rounding of [Math.round, Math.trunc]) {
    const scaled = rounding(abs * 10 ** places) / 10 ** places;
    let text = scaled.toFixed(places).replace(/0+$/, "").replace(/\.$/, "");
    if (text.startsWith("0.")) text = text.slice(1); // ".8103" fills the grid
    text = (neg ? "-" : "") + text;
    if (!forms.includes(text)) forms.push(text);
  }
  return forms;
}

/** Coefficient times a term: 1·x → "x", −1·x → "−x", 3·x → "3x". */
function coefTerm(c: Q, term: string): string {
  if (term === "") return num(c);
  if (c.eq(1)) return term;
  if (c.eq(-1)) return MINUS + term;
  if (!c.isInt()) return `(${num(c)})${term}`;
  return num(c) + term;
}

/**
 * Join signed terms: [[3,"x^2"],[-2,"x"],[5,""]] → "3x^2 − 2x + 5".
 * Zero terms are dropped; an all-zero sum prints "0".
 */
export function terms(parts: Array<[Q | number, string]>): string {
  const live = parts.map(([c, t]) => [Q.of(c), t] as [Q, string]).filter(([c]) => !c.eq(0));
  if (live.length === 0) return "0";
  return live
    .map(([c, t], i) => {
      if (i === 0) return coefTerm(c, t);
      const sign = c.lt(0) ? ` ${MINUS} ` : " + ";
      return sign + coefTerm(c.lt(0) ? c.neg() : c, t);
    })
    .join("");
}

/** ax + b */
export function linear(a: Q | number, b: Q | number, v = "x"): string {
  return terms([
    [a, v],
    [b, ""],
  ]);
}

/** ax^2 + bx + c */
export function quadratic(a: number, b: number, c: number, v = "x"): string {
  return terms([
    [a, `${v}^2`],
    [b, v],
    [c, ""],
  ]);
}

/** (x + p), printing (x − 3) for p = −3. */
export function binomial(a: number, p: number, v = "x"): string {
  return `(${terms([
    [a, v],
    [p, ""],
  ])})`;
}

export function money(v: Q | number): string {
  const x = Q.of(v).valueOf();
  return Number.isInteger(x) ? `$${x}` : `$${x.toFixed(2)}`;
}

export interface Candidate {
  value: Q;
  type: string;
  why: string;
}

/**
 * Four options from a correct value and candidate distractors. Candidates
 * that collide with the key or with each other are dropped, and the set is
 * topped up with near misses so there are always three wrong answers.
 */
export function numericChoices(
  correct: Q,
  correctWhy: string,
  candidates: Candidate[],
  r: Rng,
  render: (v: Q) => string = num,
): DraftChoice[] {
  const seen = new Set([render(correct)]);
  const wrong: DraftChoice[] = [];
  for (const c of candidates) {
    const text = render(c.value);
    if (seen.has(text) || wrong.length >= 3) continue;
    seen.add(text);
    wrong.push({ text, correct: false, distractorType: c.type, rationale: c.why });
  }
  const fillers = r.shuffle([1, -1, 2, -2, 3, 5, -3, 10]);
  for (const step of fillers) {
    if (wrong.length >= 3) break;
    const v = correct.add(correct.isInt() ? step : new Q(step, correct.d));
    const text = render(v);
    if (seen.has(text)) continue;
    seen.add(text);
    wrong.push({
      text,
      correct: false,
      distractorType: "off_by_one",
      rationale: "A near miss: usually an arithmetic slip in the last step.",
    });
  }
  return [{ text: render(correct), correct: true, rationale: correctWhy }, ...wrong];
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!);
}
