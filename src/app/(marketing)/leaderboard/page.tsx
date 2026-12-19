import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getLeaderboard } from "@/lib/blitz";
import { BLITZ } from "@/lib/domain/blitz";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";

export const metadata = {
  title: "Blitz leaderboard",
  description: "The fastest, most accurate SAT Blitz players this week.",
};
export const dynamic = "force-dynamic";

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const period = (await searchParams).period === "all" ? "all" : "week";
  const [rows, user] = await Promise.all([getLeaderboard(period, 50), getCurrentUser()]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Blitz</h1>
      <p className="mt-3 text-sm leading-relaxed text-text-muted">
        Real SAT-style questions, {BLITZ.questionSeconds} seconds each, {BLITZ.lives} lives, and a
        streak multiplier up to x{BLITZ.maxMultiplier}. Play solo, or make a room and race your
        friends live.
      </p>
      <Link href={user ? "/blitz" : "/signup?next=/blitz"} className={`${buttonClass("primary", "md")} mt-6`}>
        {user ? "Play now" : "Sign up to play"}
      </Link>

      <div className="mt-10 rounded-[var(--radius-card)] border bg-surface">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Leaderboard</p>
          <div className="flex gap-1 text-xs">
            {(["week", "all"] as const).map((p) => (
              <Link
                key={p}
                href={p === "week" ? "/leaderboard" : "/leaderboard?period=all"}
                aria-current={period === p ? "page" : undefined}
                className={cn(
                  "rounded-full px-3 py-1",
                  period === p ? "bg-accent-soft text-accent" : "text-text-muted hover:bg-surface-hover",
                )}
              >
                {p === "week" ? "This week" : "All time"}
              </Link>
            ))}
          </div>
        </div>
        <LeaderboardTable rows={rows} highlightUserId={user?.id} />
      </div>
      <p className="mt-3 text-[11px] text-text-subtle">
        Each player&apos;s best finished game. The weekly board resets on Monday at 00:00 UTC.
      </p>
    </div>
  );
}
