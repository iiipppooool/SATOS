import { Q } from "./rational";

/**
 * A small exact evaluator for the expressions generated questions print:
 * numbers, fractions, variables, + - * /, integer powers, parentheses and
 * implicit multiplication, e.g. "3(x − 2)^2 + 4xy" or "(2x + 1)(x − 5)".
 *
 * Verification evaluates the *printed* option text, so a formatting bug that
 * turned "x − 2" into "x + 2" on screen is caught even though the generator's
 * internal numbers were right.
 */

type Token =
  | { t: "num"; v: Q }
  | { t: "var"; v: string }
  | { t: "op"; v: "+" | "-" | "*" | "/" | "^" }
  | { t: "lp" }
  | { t: "rp" };

export function tokenize(src: string): Token[] {
  const s = src.replace(/[−–]/g, "-").replace(/[·×]/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i]!;
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j]!)) j += 1;
      out.push({ t: "num", v: decimalToQ(s.slice(i, j)) });
      i = j;
    } else if (/[a-z]/i.test(c)) {
      out.push({ t: "var", v: c });
      i += 1;
    } else if ("+-*/^".includes(c)) {
      out.push({ t: "op", v: c as "+" });
      i += 1;
    } else if (c === "(") {
      out.push({ t: "lp" });
      i += 1;
    } else if (c === ")") {
      out.push({ t: "rp" });
      i += 1;
    } else {
      throw new Error(`Unexpected character "${c}" in "${src}"`);
    }
  }
  return out;
}

export function decimalToQ(text: string): Q {
  if (!/^\d*\.?\d+$|^\d+\.$/.test(text)) throw new Error(`Bad number "${text}"`);
  const [whole = "0", frac = ""] = text.split(".");
  const d = 10 ** frac.length;
  return new Q(Number(whole || "0") * d + Number(frac || "0"), d);
}

/** Parse a printed number: "7", "-3", "7/4", "2.5", "−0.25". */
export function parseNumber(text: string): Q {
  const t = text.trim().replace(/[−–]/g, "-").replace(/,/g, "").replace(/^\$/, "");
  const neg = t.startsWith("-");
  const body = neg ? t.slice(1) : t;
  let v: Q;
  if (body.includes("/")) {
    const [a, b] = body.split("/");
    v = decimalToQ(a!).div(decimalToQ(b!));
  } else {
    v = decimalToQ(body);
  }
  return neg ? v.neg() : v;
}

export function evaluate(src: string, vars: Record<string, Q | number> = {}): Q {
  const tokens = tokenize(src);
  let pos = 0;
  const peek = () => tokens[pos];

  function primary(): Q {
    const tok = tokens[pos];
    if (!tok) throw new Error(`Unexpected end of "${src}"`);
    if (tok.t === "num") {
      pos += 1;
      return tok.v;
    }
    if (tok.t === "var") {
      pos += 1;
      const value = vars[tok.v];
      if (value === undefined) throw new Error(`No value for ${tok.v} in "${src}"`);
      return Q.of(value);
    }
    if (tok.t === "lp") {
      pos += 1;
      const v = sum();
      if (peek()?.t !== "rp") throw new Error(`Missing ) in "${src}"`);
      pos += 1;
      return v;
    }
    if (tok.t === "op" && tok.v === "-") {
      pos += 1;
      return power().neg();
    }
    throw new Error(`Unexpected token in "${src}"`);
  }

  function power(): Q {
    const base = primary();
    const tok = peek();
    if (tok?.t === "op" && tok.v === "^") {
      pos += 1;
      const exp = primary();
      if (!exp.isInt() || exp.n < 0) throw new Error(`Only whole-number powers in "${src}"`);
      return base.pow(exp.n);
    }
    return base;
  }

  function product(): Q {
    let v = power();
    for (;;) {
      const tok = peek();
      if (tok?.t === "op" && (tok.v === "*" || tok.v === "/")) {
        pos += 1;
        const rhs = power();
        v = tok.v === "*" ? v.mul(rhs) : v.div(rhs);
      } else if (tok && (tok.t === "num" || tok.t === "var" || tok.t === "lp")) {
        v = v.mul(power()); // implicit multiplication: 3x, 2(x+1), (x+1)(x-2)
      } else {
        return v;
      }
    }
  }

  function sum(): Q {
    let v = product();
    for (;;) {
      const tok = peek();
      if (tok?.t === "op" && (tok.v === "+" || tok.v === "-")) {
        pos += 1;
        const rhs = product();
        v = tok.v === "+" ? v.add(rhs) : v.sub(rhs);
      } else {
        return v;
      }
    }
  }

  const value = sum();
  if (pos !== tokens.length) throw new Error(`Trailing input in "${src}"`);
  return value;
}

/**
 * Whether two printed expressions are equal as functions, tested at many
 * points. Two distinct polynomials of degree below the number of points
 * cannot agree at all of them, so for the low-degree expressions used here
 * this is exact, not probabilistic.
 */
export function sameFunction(a: string, b: string, variables: string[] = ["x"]): boolean {
  const points = [-7, -3, -2, -1, 0, 1, 2, 3, 5, 11, 13];
  for (let i = 0; i < points.length; i += 1) {
    const vars: Record<string, Q> = {};
    variables.forEach((name, k) => {
      vars[name] = new Q(points[(i + k * 3) % points.length]!);
    });
    let va: Q | null = null;
    let vb: Q | null = null;
    try {
      va = evaluate(a, vars);
    } catch {
      va = null;
    }
    try {
      vb = evaluate(b, vars);
    } catch {
      vb = null;
    }
    // Both undefined at a point (e.g. a removable discontinuity) is fine.
    if (va === null && vb === null) continue;
    if (va === null || vb === null || !va.eq(vb)) return false;
  }
  return true;
}

/** Split "LHS = RHS" and evaluate both sides. */
export function equationHolds(equation: string, vars: Record<string, Q | number>): boolean {
  const [lhs, rhs, extra] = equation.split("=");
  if (lhs === undefined || rhs === undefined || extra !== undefined) {
    throw new Error(`Not an equation: "${equation}"`);
  }
  return evaluate(lhs, vars).eq(evaluate(rhs, vars));
}
