/**
 * Exact rational arithmetic for generated maths.
 *
 * Floating point would make "is this option correct?" a matter of tolerance,
 * and a verification gate with a tolerance can wave through a wrong key. Every
 * generated maths answer is computed and checked as an exact fraction instead.
 */

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export class Q {
  readonly n: number;
  readonly d: number;

  constructor(n: number, d = 1) {
    if (!Number.isInteger(n) || !Number.isInteger(d)) {
      throw new Error(`Q needs integers, got ${n}/${d}`);
    }
    if (d === 0) throw new Error("Division by zero in Q");
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error("Q overflow");
    const g = gcd(n, d);
    const sign = d < 0 ? -1 : 1;
    this.n = (sign * n) / g;
    this.d = (sign * d) / g;
  }

  static of(value: number | Q): Q {
    return value instanceof Q ? value : new Q(value);
  }

  add(o: number | Q): Q {
    const b = Q.of(o);
    return new Q(this.n * b.d + b.n * this.d, this.d * b.d);
  }
  sub(o: number | Q): Q {
    const b = Q.of(o);
    return new Q(this.n * b.d - b.n * this.d, this.d * b.d);
  }
  mul(o: number | Q): Q {
    const b = Q.of(o);
    return new Q(this.n * b.n, this.d * b.d);
  }
  div(o: number | Q): Q {
    const b = Q.of(o);
    if (b.n === 0) throw new Error("Division by zero in Q");
    return new Q(this.n * b.d, this.d * b.n);
  }
  neg(): Q {
    return new Q(-this.n, this.d);
  }
  pow(k: number): Q {
    let out = new Q(1);
    for (let i = 0; i < k; i += 1) out = out.mul(this);
    return out;
  }
  eq(o: number | Q): boolean {
    const b = Q.of(o);
    return this.n === b.n && this.d === b.d;
  }
  lt(o: number | Q): boolean {
    const b = Q.of(o);
    return this.n * b.d < b.n * this.d;
  }
  isInt(): boolean {
    return this.d === 1;
  }
  valueOf(): number {
    return this.n / this.d;
  }

  /** "3", "-2", "7/4". The form a student would grid in. */
  toString(): string {
    return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`;
  }

  /** Decimal if it terminates within `places`, otherwise the fraction. */
  toDisplay(places = 4): string {
    const scaled = (this.n * 10 ** places) / this.d;
    if (Number.isInteger(scaled)) {
      return String(Number((this.n / this.d).toFixed(places)));
    }
    return this.toString();
  }
}

export const q = (n: number, d = 1) => new Q(n, d);
