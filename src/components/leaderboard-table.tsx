import type { LeaderboardRow } from "@/lib/blitz";
import { cn } from "@/lib/cn";

export function LeaderboardTable({
  rows,
  highlightUserId,
}: {
  rows: LeaderboardRow[];
  highlightUserId?: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-xs text-text-muted">
        No finished games yet. Be the first on the board.
      </p>
    );
  }
  return (
    <ol className="divide-y">
      {rows.map((row) => (
        <li
          key={row.userId}
          className={cn(
            "flex items-center gap-3 px-4 py-2.5 text-xs",
            row.userId === highlightUserId && "bg-accent-soft",
          )}
        >
          <span className="numeric w-6 text-text-subtle">#{row.rank}</span>
          <span className="min-w-0 flex-1 truncate font-medium text-text-base">{row.name}</span>
          <span className="numeric hidden text-text-subtle sm:inline">
            {row.correct} right · best streak {row.bestStreak}
          </span>
          <span className="numeric w-14 text-right font-semibold text-text-base">
            {row.score.toLocaleString("en-US")}
          </span>
        </li>
      ))}
    </ol>
  );
}
