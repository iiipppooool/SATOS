/**
 * Consecutive-day streaks, from a set of YYYY-MM-DD (UTC) day keys.
 *
 * The streak counts back from today, or from yesterday if today has not been
 * done yet: a streak should not read zero at breakfast just because the day's
 * question is still to come.
 */
export function currentStreak(days: Iterable<string>, today: string): number {
  const set = new Set(days);
  let cursor = set.has(today) ? today : previousDay(today);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = previousDay(cursor);
  }
  return streak;
}

export function previousDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}
