import { q, Q } from "./rational";
import { parseNumber } from "./expr";
import { exactlyKeyPasses, type Draft, type Generator } from "./core";
import { gridForms, money, num, numericChoices } from "./format";

function verifyNumeric(d: Draft, test: (v: Q) => boolean): string | null {
  if (d.format === "spr") {
    return test(parseNumber(d.answers![0]!)) ? null : `typed key ${d.answers![0]} fails`;
  }
  return exactlyKeyPasses(d, (c) => test(parseNumber(c.text)));
}

/** A text table whose columns line up, rendered in monospace by the UI. */
export function table(header: string[], rows: Array<Array<string | number>>): string {
  const all = [header, ...rows.map((r) => r.map(String))];
  const widths = header.map((_, i) => Math.max(...all.map((r) => r[i]!.length)));
  return all.map((r) => r.map((cell, i) => cell.padEnd(widths[i]!)).join("   ").trimEnd()).join("\n");
}

/** Parse a table produced by table() back into cells. */
export function readTable(text: string): string[][] {
  return text.split("\n").map((line) => line.trim().split(/\s{3,}/));
}

/* ratios-rates-proportions-units ----------------------------------------- */

interface Proportion {
  ctx: number;
  a: number;
  b: number;
  c: number;
}

const PROPORTION_CONTEXTS = [
  { s: "A recipe uses {A} cups of flour for every {B} cups of sugar. How many cups of flour are needed with {C} cups of sugar?", ask: "flour" },
  { s: "On a map, {A} centimeters represent {B} kilometers. How many centimeters on the map represent {C} kilometers?", ask: "cm" },
  { s: "A printer prints {A} pages every {B} minutes. At this rate, how many pages does it print in {C} minutes?", ask: "pages" },
  { s: "A car uses {A} gallons of fuel to travel {B} miles. At this rate, how many gallons does it use to travel {C} miles?", ask: "gallons" },
  { s: "A paint mix uses {A} liters of blue for every {B} liters of white. How many liters of blue are needed with {C} liters of white?", ask: "blue" },
  { s: "A cyclist rides {A} kilometers every {B} minutes. At this rate, how many kilometers does she ride in {C} minutes?", ask: "km" },
] as const;

export const proportion: Generator<Proportion> = {
  id: "psda-proportion",
  version: 1,
  skillId: "ratios-rates-proportions-units",
  meta: {
    patternName: "Scale a proportion",
    concept: "Equal ratios: a/b = x/c, so x = a·c/b.",
    recognitionCues: ["\"for every\", \"at this rate\", a map scale"],
    fastestMethod: "Find the scale factor from b to c and apply it to a.",
    commonTraps: ["Setting up the ratio upside down"],
    expectedSeconds: 45,
  },
  sample(r) {
    const a = r.int(2, 15);
    const b = r.int(2, 12);
    if (a === b) return null;
    const k = r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15]);
    const c = r.chance(0.7) ? b * k : r.int(3, 60);
    if ((a * c) % b !== 0 && r.chance(0.6)) return null;
    return { ctx: r.int(0, PROPORTION_CONTEXTS.length - 1), a, b, c };
  },
  key: (p) => `${p.ctx},${p.a},${p.b},${p.c}`,
  build(p, r) {
    const ctx = PROPORTION_CONTEXTS[p.ctx]!;
    const ans = q(p.a * p.c, p.b);
    const d: Draft = {
      format: ans.isInt() && r.chance(0.5) ? "mcq" : "spr",
      stem: ctx.s.replace("{A}", String(p.a)).replace("{B}", String(p.b)).replace("{C}", String(p.c)),
      explanation: `${p.a}/${p.b} = x/${p.c}, so x = ${p.a} × ${p.c} / ${p.b} = ${num(ans)}.`,
      difficulty: ans.isInt() ? 2 : 3,
    };
    if (d.format === "spr") d.answers = gridForms(ans);
    else
      d.choices = numericChoices(
        ans,
        "Keeps the ratio the same.",
        [
          { value: q(p.b * p.c, p.a), type: "reciprocal", why: "Sets up the ratio upside down." },
          { value: q(p.a + p.c - p.b), type: "wrong_operation", why: "Adds the difference instead of scaling." },
          { value: q(p.a * p.c), type: "partial_solution", why: "Multiplies but forgets to divide." },
        ],
        r,
      );
    return d;
  },
  verify(p, d) {
    return verifyNumeric(d, (v) => v.mul(p.b).eq(p.a * p.c));
  },
};

interface Units {
  kind: number;
  v: number;
}

const UNIT_CONVERSIONS = [
  { from: "kilometers per hour", to: "meters per second", f: q(5, 18), how: "1 km/h = 1000 m / 3600 s = 5/18 m/s" },
  { from: "meters per second", to: "kilometers per hour", f: q(18, 5), how: "1 m/s = 3.6 km/h" },
  { from: "feet", to: "inches", f: q(12), how: "1 foot = 12 inches" },
  { from: "yards", to: "feet", f: q(3), how: "1 yard = 3 feet" },
  { from: "square feet", to: "square inches", f: q(144), how: "1 square foot = 12 × 12 = 144 square inches" },
  { from: "square yards", to: "square feet", f: q(9), how: "1 square yard = 3 × 3 = 9 square feet" },
  { from: "hours", to: "seconds", f: q(3600), how: "1 hour = 60 × 60 = 3600 seconds" },
  { from: "liters", to: "milliliters", f: q(1000), how: "1 liter = 1000 milliliters" },
] as const;

export const unitConversion: Generator<Units> = {
  id: "psda-unit-conversion",
  version: 1,
  skillId: "ratios-rates-proportions-units",
  meta: {
    patternName: "Unit conversion",
    concept: "Multiply by conversion factors arranged so the unwanted units cancel; area units square the factor.",
    recognitionCues: ["Two different units for the same quantity"],
    fastestMethod: "Write the factor as a fraction equal to 1 and cancel units.",
    commonTraps: ["Using the linear factor for square units", "Dividing when you should multiply"],
    expectedSeconds: 50,
  },
  sample(r) {
    const kind = r.int(0, UNIT_CONVERSIONS.length - 1);
    const conv = UNIT_CONVERSIONS[kind]!;
    const v = conv.f.isInt() ? r.int(2, 40) : conv.f.d * r.int(1, 12);
    return { kind, v };
  },
  key: (p) => `${p.kind},${p.v}`,
  build(p, r) {
    const conv = UNIT_CONVERSIONS[p.kind]!;
    const ans = conv.f.mul(p.v);
    const linearFactor = conv.from.startsWith("square") ? q(Math.round(Math.sqrt(conv.f.valueOf()))) : null;
    return {
      format: "mcq",
      stem: `A measurement of ${p.v} ${conv.from} is equivalent to how many ${conv.to}?`,
      explanation: `${conv.how}, so ${p.v} ${conv.from} = ${p.v} × ${num(conv.f)} = ${num(ans)} ${conv.to}.`,
      difficulty: linearFactor || !conv.f.isInt() ? 3 : 2,
      choices: numericChoices(
        ans,
        "Multiplies by the conversion factor.",
        [
          { value: q(p.v).div(conv.f), type: "reciprocal", why: "Divides by the conversion factor instead of multiplying." },
          ...(linearFactor ? [{ value: linearFactor.mul(p.v), type: "unit_error", why: "Uses the length factor for square units." }] : []),
          { value: ans.mul(10), type: "unit_error", why: "Off by a factor of ten." },
        ],
        r,
      ),
    };
  },
  verify(p, d) {
    const conv = UNIT_CONVERSIONS[p.kind]!;
    return verifyNumeric(d, (v) => v.div(conv.f).eq(p.v));
  },
};

/* percentages ------------------------------------------------------------- */

interface Percent {
  kind: "of" | "change" | "reverse" | "successive";
  base: number;
  p1: number;
  p2: number;
  ctx: number;
}

const PERCENT_ITEMS = ["jacket", "bicycle", "laptop", "concert ticket", "pair of headphones", "desk lamp", "backpack", "tennis racket"];

export const percentages: Generator<Percent> = {
  id: "psda-percent",
  version: 1,
  skillId: "percentages",
  meta: {
    patternName: "Percent problems",
    concept: "Percent of: multiply by p/100. Change: multiply by 1 ± p/100. Reverse: divide by the multiplier.",
    recognitionCues: ["A percent increase, decrease or discount", "An original price from a sale price"],
    fastestMethod: "Turn every percent change into a multiplier and chain them.",
    commonTraps: ["Adding successive percents", "Finding the original price by adding the percent back on"],
    expectedSeconds: 55,
  },
  sample(r) {
    const kind = r.pick(["of", "change", "reverse", "successive"] as const);
    const base = r.pick([40, 60, 80, 120, 150, 200, 240, 250, 300, 400, 480, 500, 600, 800]);
    const p1 = r.pick([5, 10, 15, 20, 25, 30, 40, 50, 60, 75]);
    const p2 = r.pick([5, 10, 20, 25, 50]);
    return { kind, base, p1, p2, ctx: r.int(0, PERCENT_ITEMS.length - 1) };
  },
  key: (p) => `${p.kind},${p.base},${p.p1},${p.p2},${p.ctx}`,
  build(p, r) {
    const item = PERCENT_ITEMS[p.ctx]!;
    const m1 = q(100 - p.p1, 100);
    if (p.kind === "of") {
      const ans = q(p.base * p.p1, 100);
      return {
        format: "spr",
        stem: `What is ${p.p1}% of ${p.base}?`,
        answers: gridForms(ans),
        explanation: `${p.p1}/100 × ${p.base} = ${num(ans)}.`,
        difficulty: 1,
      };
    }
    if (p.kind === "change") {
      const newer = q(p.base).mul(q(100 + p.p2 * (r.chance(0.5) ? 1 : -1), 100));
      const pct = newer.sub(p.base).div(p.base).mul(100);
      return {
        format: "spr",
        stem: `The price of a ${item} changed from ${money(p.base)} to ${money(newer)}. By what percent did the price ${pct.lt(0) ? "decrease" : "increase"}?`,
        answers: gridForms(pct.lt(0) ? pct.neg() : pct),
        explanation: `Change = ${money(newer.sub(p.base).valueOf() < 0 ? newer.sub(p.base).neg() : newer.sub(p.base))}; divide by the original ${money(p.base)} and multiply by 100: ${num(pct.lt(0) ? pct.neg() : pct)}%.`,
        difficulty: 2,
      };
    }
    if (p.kind === "reverse") {
      const sale = q(p.base).mul(m1);
      return {
        format: "mcq",
        stem: `After a ${p.p1}% discount, the sale price of a ${item} is ${money(sale)}. What was the original price?`,
        explanation: `The sale price is ${num(m1)} of the original, so original = ${money(sale)} ÷ ${String(m1.valueOf())} = ${money(p.base)}.`,
        difficulty: 3,
        choices: numericChoices(
          q(p.base),
          "Dividing the sale price by the remaining fraction recovers the original.",
          [
            { value: sale.mul(q(100 + p.p1, 100)), type: "wrong_operation", why: "Adds the percent back onto the sale price, which uses the wrong base." },
            { value: sale.add(p.p1), type: "unit_error", why: "Adds the percent as if it were dollars." },
            { value: sale.mul(q(100 - p.p1, 100)), type: "wrong_operation", why: "Applies the discount a second time." },
          ],
          r,
          money,
        ),
      };
    }
    const m2 = q(100 + p.p2, 100);
    const final = q(p.base).mul(m1).mul(m2);
    return {
      format: "mcq",
      stem: `A store reduces the price of a ${item} by ${p.p1}%, then later increases the reduced price by ${p.p2}%. The original price was ${money(p.base)}. What is the final price?`,
      explanation: `${money(p.base)} × ${String(m1.valueOf())} × ${String(m2.valueOf())} = ${money(final)}.`,
      difficulty: 3,
      choices: numericChoices(
        final,
        "Chains the two multipliers.",
        [
          { value: q(p.base).mul(q(100 - p.p1 + p.p2, 100)), type: "wrong_operation", why: "Combines the percents by adding them, which ignores that the second applies to a new base." },
          { value: q(p.base).mul(m1), type: "partial_solution", why: "Stops after the discount." },
          { value: q(p.base).mul(m2), type: "partial_solution", why: "Applies only the increase." },
        ],
        r,
        money,
      ),
    };
  },
  verify(p, d) {
    const stem = d.stem;
    if (p.kind === "of") return verifyNumeric(d, (v) => v.mul(100).eq(p.base * p.p1));
    if (p.kind === "change") {
      const [from, to] = [...stem.matchAll(/\$(\d+(?:\.\d+)?)/g)].map((m) => parseNumber(m[1]!));
      const rise = stem.includes("increase?");
      return verifyNumeric(d, (v) => from!.mul(q(100).add(rise ? v : v.neg())).div(100).eq(to!));
    }
    if (p.kind === "reverse") {
      const sale = parseNumber(stem.match(/is \$(\d+(?:\.\d+)?)\./)![1]!);
      return exactlyKeyPasses(d, (c) => parseNumber(c.text).mul(100 - p.p1).div(100).eq(sale));
    }
    // successive: apply each step separately, rounding nothing.
    let price = q(p.base);
    price = price.sub(price.mul(p.p1).div(100));
    price = price.add(price.mul(p.p2).div(100));
    return exactlyKeyPasses(d, (c) => parseNumber(c.text).eq(price));
  },
};

/* one-variable-data ------------------------------------------------------- */

interface DataSet {
  values: number[];
  ask: "mean" | "median" | "newvalue" | "range";
  ctx: number;
}

const DATA_CONTEXTS = [
  "The numbers of books read by students in a club last month",
  "The scores of a team in its recent games",
  "The daily high temperatures, in degrees Fahrenheit, recorded at a weather station",
  "The ages of the members of a chess club",
  "The numbers of emails received by an office each day",
  "The heights, in inches, of plants in an experiment",
];

export const centerSpread: Generator<DataSet> = {
  id: "psda-center-spread",
  version: 1,
  skillId: "one-variable-data",
  meta: {
    patternName: "Mean, median and range",
    concept: "Mean = sum ÷ count; median = middle value once sorted; range = max − min.",
    recognitionCues: ["A list of data values"],
    fastestMethod: "Sort first; it makes the median and range immediate and catches copying errors.",
    commonTraps: ["Taking the middle of the unsorted list as the median"],
    expectedSeconds: 60,
  },
  sample(r) {
    const n = r.pick([5, 6, 7, 8, 9]);
    const values = Array.from({ length: n }, () => r.int(2, 60));
    const ask = r.pick(["mean", "median", "newvalue", "range"] as const);
    const sum = values.reduce((a, b) => a + b, 0);
    if ((ask === "mean" || ask === "newvalue") && sum % n !== 0) return null;
    return { values, ask, ctx: r.int(0, DATA_CONTEXTS.length - 1) };
  },
  key: (p) => `${p.values.join(" ")},${p.ask}`,
  build(p, r) {
    const ctx = DATA_CONTEXTS[p.ctx]!;
    const list = p.values.join(", ");
    const sorted = [...p.values].sort((a, b) => a - b);
    const n = p.values.length;
    const sum = p.values.reduce((a, b) => a + b, 0);
    const median = n % 2 ? q(sorted[(n - 1) / 2]!) : q(sorted[n / 2 - 1]! + sorted[n / 2]!, 2);
    if (p.ask === "mean") {
      return {
        format: "mcq",
        stem: `${ctx} are listed: ${list}. What is the mean of these values?`,
        explanation: `Sum = ${sum}; there are ${n} values; mean = ${sum} ÷ ${n} = ${num(q(sum, n))}.`,
        difficulty: 1,
        choices: numericChoices(
          q(sum, n),
          "Sum divided by the number of values.",
          [
            { value: median, type: "wrong_relationship", why: "This is the median." },
            { value: q(p.values[Math.floor(n / 2)]!), type: "partial_solution", why: "Takes the middle of the unsorted list." },
            { value: q(sum, n - 1), type: "off_by_one", why: "Divides by one fewer than the number of values." },
          ],
          r,
        ),
      };
    }
    if (p.ask === "median") {
      return {
        format: "spr",
        stem: `${ctx} are listed: ${list}. What is the median of these values?`,
        answers: gridForms(median),
        explanation: `Sorted: ${sorted.join(", ")}. ${n % 2 ? `The middle value is ${num(median)}.` : `The two middle values average to ${num(median)}.`}`,
        difficulty: n % 2 ? 2 : 3,
      };
    }
    if (p.ask === "range") {
      return {
        format: "spr",
        stem: `${ctx} are listed: ${list}. What is the range of these values?`,
        answers: gridForms(sorted[n - 1]! - sorted[0]!),
        explanation: `Range = largest − smallest = ${sorted[n - 1]} − ${sorted[0]} = ${sorted[n - 1]! - sorted[0]!}.`,
        difficulty: 1,
      };
    }
    // newvalue: the mean of n values is m; one more value makes the mean m2.
    const m = q(sum, n);
    // Pick the new mean so the added value is a whole number in a sensible range.
    const options: number[] = [];
    for (let m2v = 1; m2v <= 100; m2v += 1) {
      const add = m2v * (n + 1) - sum;
      if (add >= 3 && add <= 95) options.push(m2v);
    }
    const m2 = q(r.pick(options));
    const added = m2.mul(n + 1).sub(sum).n;
    return {
      format: "spr",
      stem: `The mean of a list of ${n} numbers is ${num(m)}. When one more number is added to the list, the mean of the ${n + 1} numbers is ${num(m2)}. What number was added?`,
      answers: gridForms(added),
      explanation: `The original sum is ${n} × ${num(m)} = ${sum}. The new sum is ${n + 1} × ${num(m2)} = ${sum + added}. The added number is ${sum + added} − ${sum} = ${added}.`,
      difficulty: 3,
    };
  },
  verify(p, d) {
    const n = p.values.length;
    if (p.ask === "newvalue") {
      const m = d.stem.match(/numbers is ([^.]+)\. When .* numbers is ([^.]+?)\. What/);
      if (!m) return "cannot read means";
      const m1 = parseNumber(m[1]!.replace(/\s/g, ""));
      const m2 = parseNumber(m[2]!.replace(/\s/g, ""));
      return verifyNumeric(d, (v) => m1.mul(n).add(v).div(n + 1).eq(m2));
    }
    const listText = d.stem.match(/listed: ([\d, ]+)\./)?.[1];
    if (!listText) return "cannot read list";
    const vals = listText.split(",").map((s) => Number(s.trim()));
    if (p.ask === "mean") {
      const sum = vals.reduce((a, b) => a + b, 0);
      return verifyNumeric(d, (v) => v.mul(vals.length).eq(sum));
    }
    if (p.ask === "range") {
      return verifyNumeric(d, (v) => v.eq(Math.max(...vals) - Math.min(...vals)));
    }
    // Median by counting: as many values at or below as at or above.
    return verifyNumeric(d, (v) => {
      const below = vals.filter((x) => q(x).lt(v)).length;
      const above = vals.filter((x) => v.lt(q(x))).length;
      return below <= vals.length / 2 && above <= vals.length / 2;
    });
  },
};

/* two-variable-data ------------------------------------------------------- */

interface BestFit {
  m: number;
  b: number;
  x: number;
  ctx: number;
  ask: "predict" | "slope";
}

const FIT_CONTEXTS = [
  { y: "the predicted test score", x: "hours studied", yu: "points", xu: "hour" },
  { y: "the predicted plant height, in centimeters", x: "weeks after planting", yu: "centimeters", xu: "week" },
  { y: "the predicted number of visitors", x: "the temperature in degrees Fahrenheit", yu: "visitors", xu: "degree" },
  { y: "the predicted monthly sales, in units", x: "months since launch", yu: "units", xu: "month" },
] as const;

export const lineOfBestFit: Generator<BestFit> = {
  id: "psda-line-of-best-fit",
  version: 1,
  skillId: "two-variable-data",
  meta: {
    patternName: "Use a line of best fit",
    concept: "The fitted line predicts y from x; its slope is the predicted change in y for each one-unit increase in x.",
    recognitionCues: ["A line of best fit given as an equation", "Asks for a prediction or the meaning of the slope"],
    fastestMethod: "Substitute x for a prediction; read the coefficient of x for the slope.",
    commonTraps: ["Treating the prediction as an exact value", "Confusing slope with intercept"],
    expectedSeconds: 50,
  },
  sample(r) {
    return { m: r.pick([1.5, 2, 2.5, 3, 4, 0.5, 5, 6]), b: r.int(10, 60), x: r.int(2, 20), ctx: r.int(0, FIT_CONTEXTS.length - 1), ask: r.pick(["predict", "slope"] as const) };
  },
  key: (p) => `${p.m},${p.b},${p.x},${p.ctx},${p.ask}`,
  build(p) {
    const c = FIT_CONTEXTS[p.ctx]!;
    const mText = String(p.m);
    const eq = `y = ${mText}x + ${p.b}`;
    const intro = `A scatterplot shows data on ${c.x} and ${c.y.replace("the predicted ", "")}. The line of best fit is ${eq}, where y is ${c.y} and x is ${c.x}.`;
    const mQ = parseNumber(mText);
    if (p.ask === "predict") {
      const val = mQ.mul(p.x).add(p.b);
      return {
        format: "spr",
        stem: `${intro} According to the line of best fit, what is the predicted value of y when x = ${p.x}?`,
        answers: gridForms(val),
        explanation: `y = ${mText}(${p.x}) + ${p.b} = ${num(val)}.`,
        difficulty: 2,
      };
    }
    return {
      format: "mcq",
      stem: `${intro} Which statement best interprets ${mText} in this context?`,
      explanation: `${mText} is the slope: the predicted change in y for each increase of 1 in x.`,
      difficulty: 2,
      choices: [
        { text: `For each additional ${c.xu}, the model predicts an increase of ${mText} ${c.yu}.`, correct: true, rationale: "The slope is the predicted change per unit of x." },
        { text: `When x is 0, the model predicts ${mText} ${c.yu}.`, correct: false, distractorType: "wrong_relationship", rationale: "Describes the intercept, not the slope." },
        { text: `Every data point increases by exactly ${mText} ${c.yu} per ${c.xu}.`, correct: false, distractorType: "too_broad", rationale: "A fitted line predicts; it does not describe every point exactly." },
        { text: `For each additional ${c.xu}, the model predicts an increase of ${p.b} ${c.yu}.`, correct: false, distractorType: "swapped_values", rationale: "Uses the intercept as the rate." },
      ],
    };
  },
  verify(p, d) {
    if (p.ask === "predict") {
      const eq = d.stem.match(/fit is y = ([\d.]+)x \+ (\d+),/);
      if (!eq) return "cannot read line";
      const val = parseNumber(eq[1]!).mul(p.x).add(Number(eq[2]));
      return verifyNumeric(d, (v) => v.eq(val));
    }
    // Interpretation by role: the key must describe the x-coefficient as a
    // per-unit change, and no other option may.
    return exactlyKeyPasses(d, (c) => c.text.startsWith("For each additional") && c.text.includes(`increase of ${p.m} `));
  },
};

/* probability (two-way tables) ------------------------------------------- */

interface TwoWay {
  ctx: number;
  cells: [number, number, number, number];
  ask: "joint" | "conditional" | "marginal";
  row: 0 | 1;
  col: 0 | 1;
}

const TWO_WAY = [
  { title: "Survey of students", rows: ["Grade 10", "Grade 11"], cols: ["Prefers science", "Prefers art"], unit: "student" },
  { title: "Results of a product test", rows: ["Model A", "Model B"], cols: ["Passed", "Failed"], unit: "device" },
  { title: "Visitors to a park", rows: ["Weekday", "Weekend"], cols: ["Hiked", "Did not hike"], unit: "visitor" },
  { title: "Seeds in an experiment", rows: ["Treated", "Untreated"], cols: ["Sprouted", "Did not sprout"], unit: "seed" },
] as const;

export const twoWayProbability: Generator<TwoWay> = {
  id: "psda-two-way-probability",
  version: 1,
  skillId: "probability",
  meta: {
    patternName: "Probability from a two-way table",
    concept: "Probability = favorable count ÷ the total of the group you are choosing from. A condition shrinks that group to one row or column.",
    recognitionCues: ["A two-way table", "\"given that\", \"selected at random from\""],
    fastestMethod: "Identify the group named after \"from\" or \"given\"; that total is the denominator.",
    commonTraps: ["Dividing by the grand total when a condition restricts the group"],
    expectedSeconds: 70,
  },
  sample(r) {
    const cells = [r.int(8, 60), r.int(8, 60), r.int(8, 60), r.int(8, 60)] as [number, number, number, number];
    return { ctx: r.int(0, TWO_WAY.length - 1), cells, ask: r.pick(["joint", "conditional", "marginal"] as const), row: r.int(0, 1) as 0 | 1, col: r.int(0, 1) as 0 | 1 };
  },
  key: (p) => `${p.ctx},${p.cells.join(" ")},${p.ask},${p.row},${p.col}`,
  build(p, r) {
    const t = TWO_WAY[p.ctx]!;
    const [a, b, c, d] = p.cells;
    const grid = [
      [a, b],
      [c, d],
    ];
    const rowTot = [a + b, c + d];
    const colTot = [a + c, b + d];
    const total = a + b + c + d;
    const stimulus = table(
      ["Group", t.cols[0], t.cols[1], "Total"],
      [
        [t.rows[0], a, b, rowTot[0]!],
        [t.rows[1], c, d, rowTot[1]!],
        ["Total", colTot[0]!, colTot[1]!, total],
      ],
    );
    const cell = grid[p.row]![p.col]!;
    const colName = t.cols[p.col].toLowerCase();
    let stem: string;
    let ans: Q;
    let explanation: string;
    if (p.ask === "joint") {
      stem = `A ${t.unit} is selected at random from all ${total} in the table. What is the probability that the ${t.unit} is in the "${t.rows[p.row]}" row and the "${t.cols[p.col]}" column?`;
      ans = q(cell, total);
      explanation = `${cell} of the ${total} are in both groups: ${num(ans)}.`;
    } else if (p.ask === "conditional") {
      stem = `A ${t.unit} is selected at random from those in the "${t.rows[p.row]}" row. What is the probability that the ${t.unit} is in the "${t.cols[p.col]}" column?`;
      ans = q(cell, rowTot[p.row]!);
      explanation = `Only the "${t.rows[p.row]}" row counts: ${cell} out of ${rowTot[p.row]} gives ${num(ans)}.`;
    } else {
      stem = `A ${t.unit} is selected at random from all ${total} in the table. What is the probability that the ${t.unit} is in the "${t.cols[p.col]}" column?`;
      ans = q(colTot[p.col]!, total);
      explanation = `${colTot[p.col]} of ${total} are in the "${colName}" column: ${num(ans)}.`;
    }
    const draft: Draft = {
      format: r.chance(0.5) ? "spr" : "mcq",
      stimulus,
      stimulusTitle: t.title,
      stem,
      explanation,
      difficulty: p.ask === "conditional" ? 3 : 2,
    };
    if (draft.format === "spr") {
      draft.answers = gridForms(ans);
    } else {
      draft.format = "mcq";
      draft.choices = numericChoices(
        ans,
        "Favorable count over the correct group total.",
        [
          { value: q(cell, total), type: "wrong_relationship", why: "Divides by the grand total, ignoring the condition." },
          { value: q(cell, colTot[p.col]!), type: "swapped_values", why: "Conditions on the column instead of the row." },
          { value: q(cell, rowTot[p.row]!), type: "wrong_relationship", why: "Restricts to one row when the question does not." },
        ],
        r,
      );
    }
    return draft;
  },
  verify(p, d) {
    // Recount from the printed table, not from the parameters.
    const cells = readTable(d.stimulus!);
    const header = cells[0]!;
    const rowIdx = cells.findIndex((row) => d.stem.includes(`"${row[0]}" row`));
    const colIdx = header.findIndex((h, i) => i > 0 && d.stem.includes(`"${h}" column`));
    const total = Number(cells[3]![3]);
    let target: Q;
    if (p.ask === "joint") target = q(Number(cells[rowIdx]![colIdx]), total);
    else if (p.ask === "conditional") {
      const row = cells[rowIdx]!;
      target = q(Number(row[colIdx]), Number(row[1]) + Number(row[2]));
    } else target = q(Number(cells[1]![colIdx]) + Number(cells[2]![colIdx]), total);
    // Table totals must add up.
    for (const row of cells.slice(1, 3)) if (Number(row[1]) + Number(row[2]) !== Number(row[3])) return "row total wrong";
    return verifyNumeric(d, (v) => v.eq(target));
  },
};

/* inference-and-margin-of-error ------------------------------------------ */

interface Sample {
  ctx: number;
  n: number;
  k: number;
  N: number;
}

const SAMPLE_CONTEXTS = [
  { pop: "students at a high school", trait: "said they bike to school" },
  { pop: "residents of a town", trait: "said they support building a new library" },
  { pop: "trees in a forest", trait: "showed signs of a fungus" },
  { pop: "customers of a store", trait: "said they would join a loyalty program" },
  { pop: "phones produced by a factory in a week", trait: "had a defective screen" },
] as const;

export const sampleEstimate: Generator<Sample> = {
  id: "psda-sample-estimate",
  version: 1,
  skillId: "inference-and-margin-of-error",
  meta: {
    patternName: "Estimate a population count from a random sample",
    concept: "In a random sample, the sample proportion estimates the population proportion.",
    recognitionCues: ["A random sample with a count", "A population size"],
    fastestMethod: "Sample proportion × population size.",
    commonTraps: ["Dividing by the population", "Using a non-random sample"],
    expectedSeconds: 45,
  },
  sample(r) {
    const n = r.pick([50, 80, 100, 120, 150, 200, 250, 400, 500]);
    const N = r.pick([1200, 2000, 2400, 3000, 4000, 5000, 6000, 8000, 10000, 12000]);
    const k = r.int(5, n - 5);
    if ((k * N) % n !== 0) return null;
    return { ctx: r.int(0, SAMPLE_CONTEXTS.length - 1), n, k, N };
  },
  key: (p) => `${p.ctx},${p.n},${p.k},${p.N}`,
  build(p, r) {
    const c = SAMPLE_CONTEXTS[p.ctx]!;
    const est = q(p.k * p.N, p.n);
    return {
      format: "mcq",
      stem: `A random sample of ${p.n} ${c.pop} was selected, and ${p.k} of them ${c.trait}. There are ${p.N} ${c.pop} in total. Based on the sample, which is the best estimate of the number of ${c.pop} who ${c.trait.replace(/^said they /, "would say they ").replace(/^showed/, "show").replace(/^had/, "have")}?`,
      explanation: `${p.k}/${p.n} of the sample; ${p.k}/${p.n} × ${p.N} = ${num(est)}.`,
      difficulty: 2,
      choices: numericChoices(
        est,
        "Applies the sample proportion to the whole population.",
        [
          { value: q(p.k), type: "partial_solution", why: "This is the count in the sample only." },
          { value: q(p.N - p.k * p.N / p.n), type: "wrong_relationship", why: "Estimates the number without the trait." },
          { value: q(p.k * p.N, p.n * 10), type: "unit_error", why: "Off by a factor of ten." },
        ],
        r,
      ),
    };
  },
  verify(p, d) {
    // The estimate must make the population proportion equal the sample's.
    return verifyNumeric(d, (v) => v.mul(p.n).eq(p.k * p.N));
  },
};

interface Margin {
  ctx: number;
  est: number;
  moe: number;
}

export const marginOfError: Generator<Margin> = {
  id: "psda-margin-of-error",
  version: 1,
  skillId: "inference-and-margin-of-error",
  meta: {
    patternName: "Interpret a margin of error",
    concept: "An estimate with margin of error m gives a plausible range from estimate − m to estimate + m.",
    recognitionCues: ["\"margin of error\"", "Asks for a plausible value"],
    fastestMethod: "Build the interval, then check which option falls inside it.",
    commonTraps: ["Treating the estimate as exact", "Doubling or ignoring the margin"],
    expectedSeconds: 50,
  },
  sample(r) {
    return { ctx: r.int(0, SAMPLE_CONTEXTS.length - 1), est: r.int(20, 80), moe: r.pick([2, 3, 4, 5, 6]) };
  },
  key: (p) => `${p.ctx},${p.est},${p.moe}`,
  build(p, r) {
    const c = SAMPLE_CONTEXTS[p.ctx]!;
    const inside = p.est + r.int(-p.moe + 1, p.moe - 1);
    const outs = r.shuffle([p.est + p.moe + 2, p.est - p.moe - 2, p.est + 2 * p.moe + 1, p.est - 2 * p.moe - 1, p.est + p.moe + 5]).slice(0, 3);
    return {
      format: "mcq",
      stem: `A survey of a random sample of ${c.pop} found that ${p.est}% ${c.trait}, with an associated margin of error of ${p.moe} percentage points. Which of the following is a plausible value for the percentage of all ${c.pop} who ${c.trait.replace(/^said they /, "would say they ").replace(/^showed/, "show").replace(/^had/, "have")}?`,
      explanation: `The plausible range is ${p.est} − ${p.moe} = ${p.est - p.moe}% to ${p.est} + ${p.moe} = ${p.est + p.moe}%. Only ${inside}% falls in it.`,
      difficulty: 3,
      choices: [
        { text: `${inside}%`, correct: true, rationale: "Inside the interval." },
        ...outs.map((o) => ({
          text: `${o}%`,
          correct: false,
          distractorType: "too_broad",
          rationale: "Outside the margin of error around the estimate.",
        })),
      ],
    };
  },
  verify(p, d) {
    const m = d.stem.match(/found that (\d+)% .* margin of error of (\d+) percentage/);
    if (!m) return "cannot read survey";
    const est = Number(m[1]);
    const moe = Number(m[2]);
    return exactlyKeyPasses(d, (c) => {
      const v = Number(c.text.replace("%", ""));
      return v >= est - moe && v <= est + moe;
    });
  },
};

/* evaluating-statistical-claims ------------------------------------------ */

interface Design {
  ctx: number;
  randomSample: boolean;
  randomAssign: boolean;
}

const STUDIES = [
  { pop: "adults in a city", factor: "a daily 20-minute walk", outcome: "lower resting heart rate" },
  { pop: "students at a university", factor: "studying with background music", outcome: "higher quiz scores" },
  { pop: "tomato plants at a farm", factor: "a new fertilizer", outcome: "greater fruit yield" },
  { pop: "employees at a company", factor: "a four-day work week", outcome: "higher reported job satisfaction" },
  { pop: "residents of a county", factor: "a reminder text message", outcome: "higher voter turnout" },
] as const;

export const studyDesign: Generator<Design> = {
  id: "psda-study-design",
  version: 1,
  skillId: "evaluating-statistical-claims",
  meta: {
    patternName: "What a study's design allows you to conclude",
    concept: "Random assignment supports cause and effect; random sampling supports generalizing to the population. Each needs its own kind of randomness.",
    recognitionCues: ["A described study", "Asks which conclusion is appropriate"],
    fastestMethod: "Ask two questions: was the sample random (generalize?) and was the treatment randomly assigned (cause?).",
    commonTraps: ["Claiming cause from an observational study", "Generalizing from volunteers"],
    expectedSeconds: 75,
  },
  sample(r) {
    return { ctx: r.int(0, STUDIES.length - 1), randomSample: r.chance(0.5), randomAssign: r.chance(0.5) };
  },
  key: (p) => `${p.ctx},${p.randomSample},${p.randomAssign}`,
  build(p) {
    const s = STUDIES[p.ctx]!;
    const who = p.randomSample
      ? `A researcher selected 400 ${s.pop} at random.`
      : `A researcher asked for volunteers and enrolled 400 ${s.pop}.`;
    const how = p.randomAssign
      ? `Half were randomly assigned to ${s.factor} and half were not.`
      : `Participants chose for themselves whether to take part in ${s.factor}.`;
    const claim = {
      cg: `${s.factor[0]!.toUpperCase()}${s.factor.slice(1)} causes ${s.outcome} among ${s.pop} in general.`,
      cn: `${s.factor[0]!.toUpperCase()}${s.factor.slice(1)} causes ${s.outcome} among the participants, but the result may not extend to all ${s.pop}.`,
      ag: `Among ${s.pop} in general, those who take part in ${s.factor} tend to have ${s.outcome}, but the study does not establish cause and effect.`,
      an: `Among the participants, those in the ${s.factor} group had ${s.outcome}, but the study shows neither cause and effect nor a pattern for all ${s.pop}.`,
    };
    const key = p.randomAssign ? (p.randomSample ? "cg" : "cn") : p.randomSample ? "ag" : "an";
    return {
      format: "mcq",
      stem: `${who} ${how} Those in the ${s.factor} group had ${s.outcome} on average. Which conclusion is best supported by the study's design?`,
      explanation: `${p.randomAssign ? "Random assignment supports a cause-and-effect conclusion" : "Without random assignment, cause and effect cannot be concluded"}; ${p.randomSample ? "a random sample lets the result be generalized to all " + s.pop : "volunteers do not allow generalizing beyond the participants"}.`,
      difficulty: 4,
      choices: (Object.keys(claim) as Array<keyof typeof claim>).map((k) => ({
        text: claim[k],
        correct: k === key,
        distractorType: k === key ? undefined : k[0] !== key[0] ? "wrong_relationship" : "too_broad",
        rationale:
          k === key
            ? "Claims exactly what the sampling and the assignment support."
            : k[0] !== key[0]
              ? k[0] === "c"
                ? "Claims cause and effect without random assignment."
                : "Understates the study: random assignment does support cause and effect."
              : k[1] === "g"
                ? "Generalizes beyond a non-random sample."
                : "Fails to generalize even though the sample was random.",
      })),
    };
  },
  verify(p, d) {
    // Read the design back from the printed stem and apply the rules.
    const randomSample = /selected 400 .* at random/.test(d.stem);
    const randomAssign = /randomly assigned/.test(d.stem);
    if (randomSample !== p.randomSample || randomAssign !== p.randomAssign) return "stem misstates the design";
    return exactlyKeyPasses(d, (c) => {
      const causal = c.text.includes(" causes ");
      const general = !c.text.includes("participants");
      return causal === randomAssign && general === randomSample;
    });
  },
};

export const DATA_GENERATORS = [
  proportion,
  unitConversion,
  percentages,
  centerSpread,
  lineOfBestFit,
  twoWayProbability,
  sampleEstimate,
  marginOfError,
  studyDesign,
];
