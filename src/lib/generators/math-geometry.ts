import { q, Q } from "./rational";
import { equationHolds, evaluate, parseNumber } from "./expr";
import { exactlyKeyPasses, type Draft, type Generator, type Rng } from "./core";
import { gridForms, num, numericChoices, terms } from "./format";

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

/** "48π" → 48, "π" → 1, "5π/6" → 5/6, "(3/2)π" → 3/2. */
export function parsePi(text: string): Q {
  const t = text.replace(/[−]/g, "-").replace(/\s/g, "");
  let m = t.match(/^(-?)(\d*)π\/(\d+)$/);
  if (m) return q(Number(m[2] || "1") * (m[1] ? -1 : 1), Number(m[3]));
  m = t.match(/^\((-?\d+)\/(\d+)\)π$/);
  if (m) return q(Number(m[1]), Number(m[2]));
  m = t.match(/^(-?)(\d*)π$/);
  if (m) return q(Number(m[2] || "1") * (m[1] ? -1 : 1));
  throw new Error(`Not a multiple of π: "${text}"`);
}

export function pi(c: Q | number): string {
  const v = Q.of(c);
  if (v.isInt()) return `${v.n === 1 ? "" : v.n}π`;
  return `${v.n === 1 ? "" : v.n}π/${v.d}`;
}

/** "6√3" → 108 (the square), "√2" → 2, "7" → 49. Compares radicals exactly. */
export function squareOf(text: string): Q {
  const t = text.replace(/\s/g, "");
  const m = t.match(/^(\d*)√(\d+)$/);
  if (m) return q(Number(m[1] || "1") ** 2 * Number(m[2]));
  const v = parseNumber(t);
  return v.mul(v);
}

export function root(c: number, rad: number): string {
  if (rad === 1) return String(c);
  return `${c === 1 ? "" : c}√${rad}`;
}

/* area-and-volume --------------------------------------------------------- */

interface Solid {
  kind: "cylinder" | "cone" | "sphere" | "prism" | "scale";
  r: number;
  h: number;
  w: number;
  k: number;
}

export const volumes: Generator<Solid> = {
  id: "geo-volume",
  version: 1,
  skillId: "area-and-volume",
  meta: {
    patternName: "Volume of a solid",
    concept: "Cylinder πr²h, cone (1/3)πr²h, sphere (4/3)πr³, prism lwh. Scaling every length by k scales volume by k³.",
    recognitionCues: ["A named solid with its dimensions", "Dimensions multiplied by a factor"],
    fastestMethod: "Use the reference-sheet formula; for scaling, cube the length factor.",
    commonTraps: ["Using the diameter as the radius", "Scaling volume by k instead of k³"],
    expectedSeconds: 55,
  },
  sample(r) {
    const kind = r.pick(["cylinder", "cone", "sphere", "prism", "scale"] as const);
    const rr = r.int(2, 12);
    const h = kind === "cone" ? 3 * r.int(1, 8) : r.int(2, 15);
    const radius = kind === "sphere" ? 3 * r.int(1, 4) : rr;
    return { kind, r: radius, h, w: r.int(2, 12), k: r.int(2, 4) };
  },
  key: (p) => `${p.kind},${p.r},${p.h},${p.w},${p.k}`,
  build(p, r) {
    if (p.kind === "prism") {
      const v = p.r * p.w * p.h;
      return {
        format: "spr",
        stem: `A rectangular box has a volume of ${v} cubic inches. Its length is ${p.r} inches and its width is ${p.w} inches. What is its height, in inches?`,
        answers: gridForms(p.h),
        explanation: `V = lwh, so h = ${v} ÷ (${p.r} × ${p.w}) = ${p.h}.`,
        difficulty: 2,
      };
    }
    if (p.kind === "scale") {
      return {
        format: "mcq",
        stem: `Every edge of a cube is multiplied by ${p.k} to make a larger cube. The volume of the larger cube is how many times the volume of the original cube?`,
        explanation: `Volume scales with the cube of the length factor: ${p.k}^3 = ${p.k ** 3}.`,
        difficulty: 3,
        choices: numericChoices(
          q(p.k ** 3),
          "Volume scales by the cube of the length factor.",
          [
            { value: q(p.k), type: "wrong_relationship", why: "Scales volume by the length factor itself." },
            { value: q(p.k ** 2), type: "wrong_relationship", why: "That is how area scales, not volume." },
            { value: q(3 * p.k), type: "wrong_operation", why: "Multiplies by 3 instead of cubing." },
          ],
          r,
        ),
      };
    }
    const coef =
      p.kind === "cylinder" ? q(p.r * p.r * p.h) : p.kind === "cone" ? q(p.r * p.r * p.h, 3) : q(4 * p.r ** 3, 3);
    const description =
      p.kind === "cylinder"
        ? `A right circular cylinder has a radius of ${p.r} centimeters and a height of ${p.h} centimeters.`
        : p.kind === "cone"
          ? `A right circular cone has a radius of ${p.r} centimeters and a height of ${p.h} centimeters.`
          : `A sphere has a radius of ${p.r} centimeters.`;
    const diam = p.kind === "sphere" ? q(4 * (2 * p.r) ** 3, 3) : p.kind === "cone" ? q(4 * p.r * p.r * p.h, 3) : q(4 * p.r * p.r * p.h);
    return {
      format: "mcq",
      stem: `${description} What is its volume, in cubic centimeters?`,
      explanation:
        p.kind === "cylinder"
          ? `V = πr²h = π(${p.r})²(${p.h}) = ${pi(coef)}.`
          : p.kind === "cone"
            ? `V = (1/3)πr²h = (1/3)π(${p.r})²(${p.h}) = ${pi(coef)}.`
            : `V = (4/3)πr³ = (4/3)π(${p.r})³ = ${pi(coef)}.`,
      difficulty: p.kind === "cylinder" ? 2 : 3,
      choices: numericChoices(
        coef,
        "Correct formula with the radius.",
        [
          { value: diam, type: "unit_error", why: "Uses the diameter in place of the radius." },
          {
            value: p.kind === "cone" ? q(p.r * p.r * p.h) : p.kind === "sphere" ? q(p.r ** 3) : q(2 * p.r * p.h),
            type: p.kind === "cylinder" ? "wrong_relationship" : "partial_solution",
            why: p.kind === "cylinder" ? "Uses 2πrh, which is the side area, not the volume." : "Leaves out the fraction in the formula.",
          },
          { value: coef.mul(2), type: "wrong_operation", why: "Doubles the result." },
        ],
        r,
        pi,
      ),
    };
  },
  verify(p, d) {
    if (p.kind === "prism") return verifyNumeric(d, (v) => v.mul(p.r * p.w).eq(p.r * p.w * p.h));
    if (p.kind === "scale") {
      // Compare actual volumes of two cubes with side 1 and side k.
      return verifyNumeric(d, (v) => v.eq(q(p.k).pow(3).div(q(1).pow(3))));
    }
    // Recompute from the printed numbers via a different arrangement:
    // area of the base first, then height.
    const nums = [...d.stem.matchAll(/(\d+) centimeters/g)].map((m) => Number(m[1]));
    const radius = nums[0]!;
    const base = q(radius * radius); // × π
    const truth =
      p.kind === "cylinder" ? base.mul(nums[1]!) : p.kind === "cone" ? base.mul(nums[1]!).div(3) : base.mul(radius).mul(4).div(3);
    return exactlyKeyPasses(d, (c) => parsePi(c.text).eq(truth));
  },
};

interface Area {
  kind: "triangle" | "rect-missing" | "trapezoid";
  a: number;
  b: number;
  h: number;
}

export const areas: Generator<Area> = {
  id: "geo-area",
  version: 1,
  skillId: "area-and-volume",
  meta: {
    patternName: "Area of a plane figure",
    concept: "Triangle ½bh; rectangle lw; trapezoid ½(b₁ + b₂)h.",
    recognitionCues: ["A figure with given side lengths or a given area"],
    fastestMethod: "Write the area formula, substitute, and solve for whatever is unknown.",
    commonTraps: ["Forgetting the ½ for a triangle or trapezoid"],
    expectedSeconds: 45,
  },
  sample(r) {
    return { kind: r.pick(["triangle", "rect-missing", "trapezoid"] as const), a: r.int(2, 20), b: r.int(2, 20), h: 2 * r.int(1, 10) };
  },
  key: (p) => `${p.kind},${p.a},${p.b},${p.h}`,
  build(p, r) {
    if (p.kind === "rect-missing") {
      const area = p.a * p.h;
      return {
        format: "spr",
        stem: `A rectangular garden has an area of ${area} square meters and a length of ${p.h} meters. What is the perimeter of the garden, in meters?`,
        answers: gridForms(2 * (p.a + p.h)),
        explanation: `Width = ${area} ÷ ${p.h} = ${p.a}. Perimeter = 2(${p.h} + ${p.a}) = ${2 * (p.a + p.h)}.`,
        difficulty: 2,
      };
    }
    if (p.kind === "triangle") {
      const ans = q(p.a * p.h, 2);
      return {
        format: "mcq",
        stem: `A triangle has a base of ${p.a} inches and a height of ${p.h} inches. What is the area of the triangle, in square inches?`,
        explanation: `A = ½ × ${p.a} × ${p.h} = ${num(ans)}.`,
        difficulty: 1,
        choices: numericChoices(
          ans,
          "Half the base times the height.",
          [
            { value: q(p.a * p.h), type: "partial_solution", why: "Forgets the ½." },
            { value: q(p.a + p.h), type: "wrong_operation", why: "Adds instead of multiplying." },
            { value: q(2 * (p.a + p.h)), type: "wrong_relationship", why: "Computes a perimeter-like sum." },
          ],
          r,
        ),
      };
    }
    const ans = q((p.a + p.b) * p.h, 2);
    return {
      format: "spr",
      stem: `A trapezoid has parallel sides of lengths ${p.a} and ${p.b} feet, and the distance between them is ${p.h} feet. What is the area of the trapezoid, in square feet?`,
      answers: gridForms(ans),
      explanation: `A = ½(${p.a} + ${p.b})(${p.h}) = ${num(ans)}.`,
      difficulty: 2,
    };
  },
  verify(p, d) {
    if (p.kind === "rect-missing") {
      // Brute force the width, then the perimeter.
      const area = p.a * p.h;
      for (let w = 1; w <= area; w += 1) if (w * p.h === area) return verifyNumeric(d, (v) => v.eq(2 * (w + p.h)));
      return "no width";
    }
    if (p.kind === "triangle") return verifyNumeric(d, (v) => v.mul(2).eq(p.a * p.h));
    // Trapezoid as a rectangle plus a triangle (independent decomposition).
    const short = Math.min(p.a, p.b);
    const long = Math.max(p.a, p.b);
    const area = q(short * p.h).add(q((long - short) * p.h, 2));
    return verifyNumeric(d, (v) => v.eq(area));
  },
};

/* lines-angles-triangles -------------------------------------------------- */

interface Angles {
  kind: "triangle" | "supplementary" | "vertical" | "exterior";
  a: number;
  b: number;
  x: number;
  m1: number;
  m2: number;
}

export const angleAlgebra: Generator<Angles> = {
  id: "geo-angle-algebra",
  version: 1,
  skillId: "lines-angles-triangles",
  meta: {
    patternName: "Angle relationships with algebra",
    concept: "Triangle angles sum to 180°; a linear pair is supplementary; vertical angles are equal; an exterior angle equals the two remote interior angles.",
    recognitionCues: ["Angle measures written as expressions in x"],
    fastestMethod: "Write the one equation the relationship gives, solve for x, then substitute if an angle is asked.",
    commonTraps: ["Reporting x when an angle measure is asked"],
    expectedSeconds: 60,
  },
  sample(r) {
    const kind = r.pick(["triangle", "supplementary", "vertical", "exterior"] as const);
    const x = r.int(5, 30);
    const m1 = r.int(2, 6);
    const m2 = r.int(1, 5);
    if (kind === "vertical" && m1 === m2) return null;
    return { kind, a: r.int(-20, 40), b: r.int(-20, 40), x, m1, m2 };
  },
  key: (p) => Object.values(p).join(","),
  build(p) {
    const e1 = (m: number, c: number) => `(${terms([[m, "x"], [c, ""]])})°`;
    const A1 = p.m1 * p.x + p.a;
    if (p.kind === "triangle") {
      const A2 = p.m2 * p.x + p.b;
      const A3 = 180 - A1 - A2;
      if (A1 <= 0 || A2 <= 0 || A3 <= 0) throw new Error("bad triangle");
      return {
        format: "spr",
        stem: `In triangle PQR, the measure of angle P is ${e1(p.m1, p.a)}, the measure of angle Q is ${e1(p.m2, p.b)}, and the measure of angle R is ${A3}°. What is the value of x?`,
        answers: gridForms(p.x),
        explanation: `${e1(p.m1, p.a).replace("°", "")} + ${e1(p.m2, p.b).replace("°", "")} + ${A3} = 180, so ${p.m1 + p.m2}x = ${180 - A3 - p.a - p.b} and x = ${p.x}.`,
        difficulty: 3,
      };
    }
    if (p.kind === "supplementary") {
      const B = 180 - A1;
      const c = B - p.m2 * p.x;
      if (A1 <= 0 || B <= 0) throw new Error("bad pair");
      return {
        format: "spr",
        stem: `Two angles form a linear pair. Their measures are ${e1(p.m1, p.a)} and ${e1(p.m2, c)}. What is the measure, in degrees, of the larger angle?`,
        answers: gridForms(Math.max(A1, B)),
        explanation: `A linear pair sums to 180°: ${p.m1 + p.m2}x + ${p.a + c} = 180, so x = ${p.x}. The angles are ${A1}° and ${B}°.`,
        difficulty: 3,
      };
    }
    if (p.kind === "vertical") {
      const c = A1 - p.m2 * p.x;
      if (A1 <= 0 || A1 >= 180) throw new Error("bad vertical");
      return {
        format: "spr",
        stem: `Two lines intersect, forming a pair of vertical angles with measures ${e1(p.m1, p.a)} and ${e1(p.m2, c)}. What is the value of x?`,
        answers: gridForms(p.x),
        explanation: `Vertical angles are equal: ${terms([[p.m1, "x"], [p.a, ""]])} = ${terms([[p.m2, "x"], [c, ""]])}, so x = ${p.x}.`,
        difficulty: 3,
      };
    }
    const A2 = p.m2 * p.x + p.b;
    const ext = A1 + A2;
    if (A1 <= 0 || A2 <= 0 || ext >= 180) throw new Error("bad exterior");
    return {
      format: "spr",
      stem: `In a triangle, two interior angles measure ${e1(p.m1, p.a)} and ${e1(p.m2, p.b)}. The exterior angle at the third vertex measures ${ext}°. What is the value of x?`,
      answers: gridForms(p.x),
      explanation: `An exterior angle equals the sum of the two remote interior angles: ${p.m1 + p.m2}x + ${p.a + p.b} = ${ext}, so x = ${p.x}.`,
      difficulty: 4,
    };
  },
  verify(p, d) {
    const v = parseNumber(d.answers![0]!);
    const exprs = [...d.stem.matchAll(/\(([^()°]+)\)°/g)].map((m) => m[1]!);
    if (p.kind === "supplementary") {
      // Solve for x by brute force over integers, then report the larger angle.
      for (let x = -50; x <= 200; x += 1) {
        const [a, b] = exprs.map((e) => Number(eqVal(e, x)));
        if (a! + b! === 180 && a! > 0 && b! > 0) return v.eq(Math.max(a!, b!)) ? null : "angle wrong";
      }
      return "no x";
    }
    const x = v.n;
    const vals = exprs.map((e) => eqVal(e, x));
    if (vals.some((a) => !(a.valueOf() > 0))) return "non-positive angle";
    if (p.kind === "triangle") {
      const R = Number(d.stem.match(/angle R is (\d+)°/)![1]);
      return vals[0]!.add(vals[1]!).add(R).eq(180) ? null : "angles do not sum to 180";
    }
    if (p.kind === "vertical") return vals[0]!.eq(vals[1]!) ? null : "not equal";
    const ext = Number(d.stem.match(/measures (\d+)°\./)![1]);
    return vals[0]!.add(vals[1]!).eq(ext) ? null : "exterior wrong";
  },
};

function eqVal(expr: string, x: number): Q {
  return evaluate(expr, { x });
}

interface Similar {
  a: number;
  b: number;
  k: Q;
  ask: "side" | "perimeter";
}

export const similarTriangles: Generator<Similar> = {
  id: "geo-similar-triangles",
  version: 1,
  skillId: "lines-angles-triangles",
  meta: {
    patternName: "Similar triangles",
    concept: "Corresponding sides of similar triangles are in one constant ratio, and so are their perimeters.",
    recognitionCues: ["Triangles stated to be similar, with corresponding vertices named in order"],
    fastestMethod: "Find the scale factor from one pair of corresponding sides and apply it.",
    commonTraps: ["Matching sides that do not correspond"],
    expectedSeconds: 60,
  },
  sample(r) {
    return { a: r.int(3, 15), b: r.int(3, 15), k: r.pick([q(2), q(3), q(3, 2), q(5, 2), q(4, 3), q(1, 2)]), ask: r.pick(["side", "perimeter"] as const) };
  },
  key: (p) => `${p.a},${p.b},${p.k},${p.ask}`,
  build(p, r) {
    const A = q(p.a);
    const B = q(p.b);
    const A2 = A.mul(p.k);
    const B2 = B.mul(p.k);
    if (!A2.isInt() || !B2.isInt()) throw new Error("non-integer sides");
    if (p.ask === "side") {
      return {
        format: "mcq",
        stem: `Triangle ABC is similar to triangle DEF, where A, B and C correspond to D, E and F. AB = ${p.a}, BC = ${p.b} and DE = ${num(A2)}. What is the length of EF?`,
        explanation: `The scale factor is DE/AB = ${num(A2)}/${p.a} = ${num(p.k)}, so EF = ${num(p.k)} × ${p.b} = ${num(B2)}.`,
        difficulty: 3,
        choices: numericChoices(
          B2,
          "Applies the same scale factor to the corresponding side.",
          [
            { value: B.div(p.k), type: "reciprocal", why: "Uses the scale factor upside down." },
            { value: B.add(A2.sub(A)), type: "wrong_operation", why: "Adds the difference instead of scaling." },
            { value: A2, type: "swapped_values", why: "Gives DE instead of EF." },
          ],
          r,
        ),
      };
    }
    const c = r.int(Math.abs(p.a - p.b) + 1, p.a + p.b - 1);
    const per = A.add(B).add(c).mul(p.k);
    if (!per.isInt()) throw new Error("non-integer perimeter");
    return {
      format: "spr",
      stem: `Triangle ABC is similar to triangle DEF, where A, B and C correspond to D, E and F. The sides of triangle ABC have lengths ${p.a}, ${p.b} and ${c}, and DE = ${num(A2)} where AB = ${p.a}. What is the perimeter of triangle DEF?`,
      answers: gridForms(per),
      explanation: `Scale factor ${num(p.k)}; perimeter of ABC is ${p.a + p.b + c}, so DEF's is ${num(per)}.`,
      difficulty: 4,
    };
  },
  verify(p, d) {
    if (p.ask === "side") {
      const ab = Number(d.stem.match(/AB = (\d+)/)![1]);
      const bc = Number(d.stem.match(/BC = (\d+)/)![1]);
      const de = parseNumber(d.stem.match(/DE = ([\d/]+)/)![1]!);
      // Cross-multiplication: AB/DE = BC/EF.
      return exactlyKeyPasses(d, (ch) => q(ab).mul(parseNumber(ch.text)).eq(de.mul(bc)));
    }
    const sides = d.stem.match(/lengths (\d+), (\d+) and (\d+)/)!.slice(1).map(Number);
    const de = parseNumber(d.stem.match(/DE = ([\d/]+)/)![1]!);
    const k = de.div(sides[0]!);
    // Triangle inequality must hold for the printed sides.
    const [x, y, z] = sides as [number, number, number];
    if (!(x + y > z && x + z > y && y + z > x)) return "not a triangle";
    return verifyNumeric(d, (v) => v.eq(k.mul(x + y + z)));
  },
};

/* right-triangles-and-trigonometry --------------------------------------- */

const TRIPLES: Array<[number, number, number]> = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
  [9, 40, 41],
];

interface RightTri {
  t: number;
  k: number;
  ask: "hyp" | "leg" | "sin" | "cos" | "tan";
  swap: boolean;
}

export const rightTriangles: Generator<RightTri> = {
  id: "geo-right-triangle",
  version: 1,
  skillId: "right-triangles-and-trigonometry",
  meta: {
    patternName: "Pythagorean theorem and trig ratios",
    concept: "a² + b² = c²; sine = opposite/hypotenuse, cosine = adjacent/hypotenuse, tangent = opposite/adjacent.",
    recognitionCues: ["A right triangle with two sides known"],
    fastestMethod: "Spot a scaled Pythagorean triple; for a ratio, label opposite and adjacent relative to the named angle first.",
    commonTraps: ["Using the hypotenuse as a leg", "Opposite and adjacent swapped"],
    expectedSeconds: 55,
  },
  sample(r) {
    return { t: r.int(0, TRIPLES.length - 1), k: r.int(1, 4), ask: r.pick(["hyp", "leg", "sin", "cos", "tan"] as const), swap: r.chance(0.5) };
  },
  key: (p) => `${p.t},${p.k},${p.ask},${p.swap}`,
  build(p, r) {
    const [a0, b0, c0] = TRIPLES[p.t]!;
    const [a, b] = p.swap ? [b0 * p.k, a0 * p.k] : [a0 * p.k, b0 * p.k];
    const c = c0 * p.k;
    if (p.ask === "hyp") {
      return {
        format: "spr",
        stem: `In right triangle JKL, angle K is the right angle, JK = ${a} and KL = ${b}. What is the length of JL?`,
        answers: gridForms(c),
        explanation: `JL² = ${a}² + ${b}² = ${a * a + b * b}, so JL = ${c}.`,
        difficulty: 2,
      };
    }
    if (p.ask === "leg") {
      return {
        format: "spr",
        stem: `In right triangle JKL, angle K is the right angle, JL = ${c} and JK = ${a}. What is the length of KL?`,
        answers: gridForms(b),
        explanation: `KL² = ${c}² − ${a}² = ${c * c - a * a}, so KL = ${b}.`,
        difficulty: 2,
      };
    }
    // Angle J: opposite side KL = b, adjacent JK = a, hypotenuse JL = c.
    const ratio = p.ask === "sin" ? q(b, c) : p.ask === "cos" ? q(a, c) : q(b, a);
    const name = { sin: "sin(J)", cos: "cos(J)", tan: "tan(J)" }[p.ask];
    return {
      format: "mcq",
      stem: `In right triangle JKL, angle K is the right angle, JK = ${a}, KL = ${b} and JL = ${c}. What is the value of ${name}?`,
      explanation: `Relative to angle J, the opposite side is KL = ${b}, the adjacent side is JK = ${a}, and the hypotenuse is JL = ${c}. So ${name} = ${num(ratio)}.`,
      difficulty: 3,
      choices: numericChoices(
        ratio,
        "Uses the sides as labelled from angle J.",
        [
          { value: q(a, c), type: "swapped_values", why: "Uses the adjacent side where the opposite belongs." },
          { value: q(b, c), type: "swapped_values", why: "Uses the opposite side where the adjacent belongs." },
          { value: q(a, b), type: "reciprocal", why: "The ratio is upside down." },
          { value: q(c, a), type: "reciprocal", why: "The ratio is upside down." },
        ].filter((x) => !x.value.eq(ratio)),
        r,
      ),
    };
  },
  verify(p, d) {
    const get = (name: string) => {
      const m = d.stem.match(new RegExp(`${name} = (\\d+)`));
      return m ? Number(m[1]) : null;
    };
    const JK = get("JK");
    const KL = get("KL");
    const JL = get("JL");
    if (p.ask === "hyp") return verifyNumeric(d, (v) => v.mul(v).eq(JK! * JK! + KL! * KL!));
    if (p.ask === "leg") return verifyNumeric(d, (v) => v.mul(v).add(JK! * JK!).eq(JL! * JL!));
    if (JK! ** 2 + KL! ** 2 !== JL! ** 2) return "not a right triangle";
    const truth = p.ask === "sin" ? q(KL!, JL!) : p.ask === "cos" ? q(JK!, JL!) : q(KL!, JK!);
    return verifyNumeric(d, (v) => v.eq(truth));
  },
};

interface Special {
  kind: "30-60-90" | "45-45-90";
  s: number;
  given: "short" | "hyp" | "leg";
}

export const specialTriangles: Generator<Special> = {
  id: "geo-special-right",
  version: 1,
  skillId: "right-triangles-and-trigonometry",
  meta: {
    patternName: "Special right triangles",
    concept: "45-45-90 sides are s, s, s√2; 30-60-90 sides are s, s√3, 2s.",
    recognitionCues: ["Angles of 30°, 45° or 60° in a right triangle"],
    fastestMethod: "Find s from the given side, then read the asked side from the pattern.",
    commonTraps: ["Putting √3 on the side opposite 30°"],
    expectedSeconds: 60,
  },
  sample(r) {
    return { kind: r.pick(["30-60-90", "45-45-90"] as const), s: r.int(2, 14), given: r.pick(["short", "hyp", "leg"] as const) };
  },
  key: (p) => `${p.kind},${p.s},${p.given}`,
  build(p, r) {
    if (p.kind === "45-45-90") {
      const hyp = root(p.s, 2);
      return {
        format: "mcq",
        stem: `In an isosceles right triangle, each leg has length ${p.s}. What is the length of the hypotenuse?`,
        explanation: `The hypotenuse is a leg times √2: ${hyp}.`,
        difficulty: 3,
        choices: r.shuffle([
          { text: hyp, correct: true, rationale: "Leg × √2." },
          { text: root(p.s, 3), correct: false, distractorType: "wrong_relationship", rationale: "Uses the 30-60-90 pattern." },
          { text: String(2 * p.s), correct: false, distractorType: "wrong_relationship", rationale: "Doubles the leg, as in a 30-60-90 triangle." },
          { text: String(p.s * p.s), correct: false, distractorType: "wrong_operation", rationale: "Squares the leg but does not add or take the root." },
        ]),
      };
    }
    // 30-60-90 with short leg s: long leg s√3, hypotenuse 2s.
    const givenText =
      p.given === "hyp"
        ? `the hypotenuse has length ${2 * p.s}`
        : `the side opposite the 30° angle has length ${p.s}`;
    const askLong = p.given !== "leg";
    return {
      format: "mcq",
      stem: `In a right triangle with angles of 30°, 60° and 90°, ${givenText}. What is the length of the side opposite the 60° angle?`,
      explanation: `The side opposite 30° is ${p.s}; the side opposite 60° is that times √3: ${root(p.s, 3)}.`,
      difficulty: askLong ? 4 : 3,
      choices: [
        { text: root(p.s, 3), correct: true, rationale: "Short leg × √3." },
        { text: root(p.s, 2), correct: false, distractorType: "wrong_relationship", rationale: "Uses the 45-45-90 pattern." },
        { text: String(2 * p.s), correct: false, distractorType: "swapped_values", rationale: "That is the hypotenuse." },
        { text: root(2 * p.s, 3), correct: false, distractorType: "partial_solution", rationale: "Multiplies the hypotenuse by √3 instead of the short leg." },
      ],
    };
  },
  verify(p, d) {
    // Compare squared lengths against the Pythagorean relation of the pattern.
    if (p.kind === "45-45-90") {
      const leg = Number(d.stem.match(/length (\d+)\./)![1]);
      return exactlyKeyPasses(d, (c) => squareOf(c.text).eq(2 * leg * leg));
    }
    const hyp = d.stem.includes("hypotenuse has length")
      ? Number(d.stem.match(/hypotenuse has length (\d+)/)![1])
      : 2 * Number(d.stem.match(/30° angle has length (\d+)/)![1]);
    const short = hyp / 2;
    // long² = hyp² − short²
    return exactlyKeyPasses(d, (c) => squareOf(c.text).eq(hyp * hyp - short * short));
  },
};

interface Cofunction {
  a: number;
  kind: "cofunction" | "radians";
}

export const trigIdentities: Generator<Cofunction> = {
  id: "geo-trig-identities",
  version: 1,
  skillId: "right-triangles-and-trigonometry",
  meta: {
    patternName: "Complementary angles and radians",
    concept: "sin(x°) = cos((90 − x)°). To convert degrees to radians, multiply by π/180.",
    recognitionCues: ["sin of one angle equals cos of another", "An angle in degrees and an answer in radians"],
    fastestMethod: "For sine and cosine, the two angles add to 90°. For radians, reduce x/180 and attach π.",
    commonTraps: ["Making the angles add to 180°"],
    expectedSeconds: 40,
  },
  sample(r) {
    const kind = r.pick(["cofunction", "radians"] as const);
    const a = kind === "cofunction" ? r.int(5, 85) : r.pick([15, 20, 30, 36, 40, 45, 60, 72, 90, 120, 135, 150, 210, 225, 240, 270, 300, 315, 330]);
    if (kind === "cofunction" && a === 45) return null;
    return { a, kind };
  },
  key: (p) => `${p.a},${p.kind}`,
  build(p, r) {
    if (p.kind === "cofunction") {
      return {
        format: "spr",
        stem: `In a right triangle, the acute angles measure x° and ${p.a}°. If sin(x°) = cos(${p.a}°), what is the value of x?`,
        answers: gridForms(90 - p.a),
        explanation: `Sine of an angle equals cosine of its complement, so x = 90 − ${p.a} = ${90 - p.a}.`,
        difficulty: 3,
      };
    }
    const rad = q(p.a, 180);
    return {
      format: "mcq",
      stem: `What is the measure of a ${p.a}° angle in radians?`,
      explanation: `${p.a} × π/180 = ${pi(rad)}.`,
      difficulty: 3,
      choices: numericChoices(
        rad,
        "Multiplies by π/180.",
        [
          { value: q(p.a, 360), type: "unit_error", why: "Divides by 360 instead of 180." },
          { value: q(180, p.a), type: "reciprocal", why: "Uses 180/x instead of x/180." },
          { value: q(p.a, 90), type: "unit_error", why: "Divides by 90 instead of 180." },
        ],
        r,
        pi,
      ),
    };
  },
  verify(p, d) {
    if (p.kind === "cofunction") {
      const x = parseNumber(d.answers![0]!);
      // In a right triangle the two acute angles sum to 90°.
      return x.add(p.a).eq(90) && x.valueOf() > 0 ? null : "not complementary";
    }
    // Converting back to degrees must give the stated angle.
    return exactlyKeyPasses(d, (c) => parsePi(c.text).mul(180).eq(p.a));
  },
};

/* circles ----------------------------------------------------------------- */

interface Circle {
  kind: "arc" | "sector" | "area" | "equation-r" | "equation-center";
  r: number;
  angle: number;
  h: number;
  k: number;
}

export const circles: Generator<Circle> = {
  id: "geo-circles",
  version: 1,
  skillId: "circles",
  meta: {
    patternName: "Circle measures and equations",
    concept: "Arc length = (θ/360)·2πr; sector area = (θ/360)·πr²; (x − h)² + (y − k)² = r² has centre (h, k) and radius r.",
    recognitionCues: ["A central angle and a radius", "A circle equation, possibly expanded"],
    fastestMethod: "Take the fraction θ/360 of the whole circumference or area; complete the square for an expanded equation.",
    commonTraps: ["Using the diameter as the radius", "Reading the centre's signs directly from (x + h)"],
    expectedSeconds: 70,
  },
  sample(r) {
    return {
      kind: r.pick(["arc", "sector", "area", "equation-r", "equation-center"] as const),
      r: r.int(2, 15),
      angle: r.pick([30, 40, 45, 60, 72, 90, 120, 135, 150, 180, 240, 270]),
      h: nz(r, -9, 9),
      k: nz(r, -9, 9),
    };
  },
  key: (p) => `${p.kind},${p.r},${p.angle},${p.h},${p.k}`,
  build(p, r) {
    if (p.kind === "arc" || p.kind === "sector") {
      const frac = q(p.angle, 360);
      const val = p.kind === "arc" ? frac.mul(2 * p.r) : frac.mul(p.r * p.r);
      return {
        format: "mcq",
        stem: `A circle has a radius of ${p.r} inches. A central angle of ${p.angle}° intercepts ${p.kind === "arc" ? "an arc" : "a sector"} of the circle. What is the ${p.kind === "arc" ? "length of the arc, in inches" : "area of the sector, in square inches"}?`,
        explanation: `${p.angle}/360 = ${num(frac)} of the circle; ${p.kind === "arc" ? `${num(frac)} × 2π(${p.r})` : `${num(frac)} × π(${p.r})²`} = ${pi(val)}.`,
        difficulty: 3,
        choices: numericChoices(
          val,
          "The angle's fraction of the whole circle.",
          [
            {
              value: p.kind === "arc" ? frac.mul(p.r * p.r) : frac.mul(2 * p.r),
              type: "wrong_relationship",
              why: p.kind === "arc" ? "Uses area instead of circumference." : "Uses circumference instead of area.",
            },
            { value: p.kind === "arc" ? q(2 * p.r) : q(p.r * p.r), type: "partial_solution", why: "Gives the whole circle." },
            { value: p.kind === "arc" ? frac.mul(p.r) : frac.mul(4 * p.r * p.r), type: "unit_error", why: "Mixes up radius and diameter." },
          ],
          r,
          pi,
        ),
      };
    }
    if (p.kind === "area") {
      const d = 2 * p.r;
      return {
        format: "mcq",
        stem: `A circular rug has a diameter of ${d} feet. What is the area of the rug, in square feet?`,
        explanation: `Radius = ${p.r}, so area = π(${p.r})² = ${pi(p.r * p.r)}.`,
        difficulty: 2,
        choices: numericChoices(
          q(p.r * p.r),
          "πr² with r = half the diameter.",
          [
            { value: q(d * d), type: "unit_error", why: "Uses the diameter as the radius." },
            { value: q(d), type: "wrong_relationship", why: "That is the circumference." },
            { value: q(2 * p.r * p.r), type: "wrong_operation", why: "Doubles the area." },
          ],
          r,
          pi,
        ),
      };
    }
    // Expanded circle equation: x² + y² + Dx + Ey + F = 0
    const D = -2 * p.h;
    const E = -2 * p.k;
    const F = p.h * p.h + p.k * p.k - p.r * p.r;
    const rest = terms([[D, "x"], [E, "y"], [F, ""]]);
    const eq = `x^2 + y^2 ${rest.startsWith("−") ? `− ${rest.slice(1)}` : `+ ${rest}`} = 0`;
    if (p.kind === "equation-r") {
      return {
        format: "spr",
        stem: `The equation of a circle in the xy-plane is ${eq}. What is the radius of the circle?`,
        answers: gridForms(p.r),
        explanation: `Complete the square: (x ${p.h < 0 ? "+" : "−"} ${Math.abs(p.h)})² + (y ${p.k < 0 ? "+" : "−"} ${Math.abs(p.k)})² = ${p.r * p.r}, so the radius is ${p.r}.`,
        difficulty: 5,
      };
    }
    const fmt = (h: number, k: number) => `(${num(h)}, ${num(k)})`;
    return {
      format: "mcq",
      stem: `The equation of a circle in the xy-plane is ${eq}. What are the coordinates of the center of the circle?`,
      explanation: `Complete the square in x and y: the center is (${num(p.h)}, ${num(p.k)}).`,
      difficulty: 4,
      choices: [
        { text: fmt(p.h, p.k), correct: true, rationale: "Half the opposite of each linear coefficient." },
        { text: fmt(-p.h, -p.k), correct: false, distractorType: "sign_error", rationale: "Keeps the signs of the linear coefficients." },
        { text: fmt(D, E), correct: false, distractorType: "partial_solution", rationale: "Uses the coefficients without halving or changing sign." },
        { text: fmt(p.k, p.h), correct: false, distractorType: "swapped_values", rationale: "Swaps the coordinates." },
      ],
    };
  },
  verify(p, d) {
    if (p.kind === "arc" || p.kind === "sector") {
      const R = Number(d.stem.match(/radius of (\d+)/)![1]);
      const deg = Number(d.stem.match(/angle of (\d+)°/)![1]);
      const truth = p.kind === "arc" ? q(deg * 2 * R, 360) : q(deg * R * R, 360);
      return exactlyKeyPasses(d, (c) => parsePi(c.text).eq(truth));
    }
    if (p.kind === "area") {
      const diam = Number(d.stem.match(/diameter of (\d+)/)![1]);
      return exactlyKeyPasses(d, (c) => parsePi(c.text).mul(4).eq(diam * diam));
    }
    const eq = d.stem.match(/is (x\^2 .+ = 0)\./)![1]!;
    // The centre must be equidistant (radius r) from points on the circle:
    // (h + r, k), (h, k + r), (h − r, k) all satisfy the printed equation.
    if (p.kind === "equation-r") {
      const R = parseNumber(d.answers![0]!);
      return [
        [p.h + R.n, p.k],
        [p.h, p.k + R.n],
        [p.h - R.n, p.k],
      ].every(([x, y]) => equationHolds(eq, { x: x!, y: y! }))
        ? null
        : "radius does not fit";
    }
    return exactlyKeyPasses(d, (c) => {
      const m = c.text.replace(/−/g, "-").match(/\((-?\d+), (-?\d+)\)/);
      if (!m) return false;
      const [h, k] = [Number(m[1]), Number(m[2])];
      return [
        [h + p.r, k],
        [h, k + p.r],
        [h - p.r, k],
        [h, k - p.r],
      ].every(([x, y]) => equationHolds(eq, { x: x!, y: y! }));
    });
  },
};

export const GEOMETRY_GENERATORS = [
  volumes,
  areas,
  angleAlgebra,
  similarTriangles,
  rightTriangles,
  specialTriangles,
  trigIdentities,
  circles,
];
