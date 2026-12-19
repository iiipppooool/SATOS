/** Exact public paths. */
const PUBLIC_EXACT = new Set(["/"]);

/** Public prefixes: marketing pages, auth, and the Stripe webhook. */
const PUBLIC_PREFIXES = [
  "/login",
  "/signup",
  "/practice-tests",
  "/question-bank",
  "/score-calculator",
  "/pricing",
  "/daily",
  "/leaderboard",
  "/privacy",
  "/terms",
  "/api/stripe/webhook",
];

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
