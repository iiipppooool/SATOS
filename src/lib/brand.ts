/**
 * Brand and product configuration, in one place.
 *
 * The name below is a placeholder. Renaming the product is a change to this
 * file plus the favicon; no component hard-codes the name.
 */

export const BRAND = {
  name: "Upscore",
  /** Single letter shown in the logo tile. */
  mark: "U",
  tagline: "Digital SAT practice that tells you exactly where your points are.",
  supportEmail: "support@example.com",
  social: [] as Array<{ label: string; href: string }>,
} as const;

/**
 * Upcoming SAT administrations shown in the landing-page countdown.
 *
 * VERIFY these against the College Board's published calendar before launch
 * and whenever a new year's dates are announced: satsuite.collegeboard.org.
 * Past dates are filtered out automatically, so stale entries only disappear,
 * they never show a negative countdown.
 */
export const SAT_DATES: string[] = ["2027-03-06", "2027-05-01"];

export function upcomingSatDates(now: Date = new Date(), limit = 2) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return SAT_DATES.map((iso) => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    const at = Date.UTC(y, m - 1, d);
    return { iso, at: new Date(at), days: Math.round((at - today) / 86_400_000) };
  })
    .filter((entry) => entry.days >= 0)
    .sort((a, b) => a.days - b.days)
    .slice(0, limit);
}

/**
 * What the free plan includes. Everything not listed as limited here is free.
 * The paid plan removes every limit.
 */
export const FREE_LIMITS = {
  /** Full practice tests a free account can start (Practice Test 1..n). */
  practiceTests: 1,
  /** Question-bank questions per UTC day. */
  bankQuestionsPerDay: 25,
  /** The AI tutor is paid-only. */
  aiTutor: false,
} as const;

export const PLAN_NAME = { free: "Free", paid: "Plus" } as const;

/**
 * Plans offered on the pricing page. The amounts shown come from Stripe when
 * it is configured (see src/lib/billing.ts); `fallbackDisplay` is only shown
 * when Stripe cannot be reached, and is labelled as such.
 */
export const PAID_PLANS = [
  {
    id: "monthly",
    label: "Monthly",
    envPrice: "STRIPE_PRICE_MONTHLY",
    interval: "month",
    fallbackDisplay: "$19",
  },
  {
    id: "yearly",
    label: "Yearly",
    envPrice: "STRIPE_PRICE_YEARLY",
    interval: "year",
    fallbackDisplay: "$119",
  },
] as const;

export type PaidPlanId = (typeof PAID_PLANS)[number]["id"];

export const PAID_FEATURES = [
  "Every full-length practice test",
  "Unlimited question bank practice",
  "AI tutor that explains your mistakes",
  "Full score reports for every test",
];

export const FREE_FEATURES = [
  `${FREE_LIMITS.practiceTests} full-length adaptive practice test`,
  `${FREE_LIMITS.bankQuestionsPerDay} question bank questions a day`,
  "Blitz, solo and multiplayer",
  "Vocabulary flashcards",
  "Daily question, score calculator and study plan",
];
