/**
 * Pure access rules, kept free of I/O so they can be tested directly.
 */

/**
 * Whether a cached Stripe status grants paid access.
 *
 * past_due keeps access: Stripe is still retrying the card, and cutting a
 * student off mid-revision over a failed renewal is the fastest way to lose
 * them.
 */
export function isPaidStatus(
  status: string,
  currentPeriodEnd: Date | null,
  now: Date,
): boolean {
  if (status === "active" || status === "trialing") return true;
  // past_due only while inside the period, so a long-failed card does not
  // keep access forever if Stripe's retry settings never cancel it.
  if (status === "past_due") return currentPeriodEnd !== null && currentPeriodEnd > now;
  // "Cancel at period end" stays "active" in Stripe until the period ends, so
  // a "canceled" status means access has genuinely ended.
  return false;
}

/** YYYY-MM-DD in UTC, the key for every per-day limit. */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** How many more questions a limited user may answer today. */
export function remainingToday(limit: number | null, usedToday: number): number | null {
  if (limit === null) return null;
  return Math.max(0, limit - usedToday);
}
