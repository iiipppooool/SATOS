import { Heart, Swords, Users, Zap } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getLeaderboard } from "@/lib/blitz";
import { BLITZ } from "@/lib/domain/blitz";
import { prisma } from "@/lib/db";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { Card, CardBody, CardHeader, CardTitle, SectionHeading, buttonClass } from "@/components/ui";
import { createRoomAction, playSoloAction } from "./actions";
import { JoinForm } from "./join-form";

export const metadata = { title: "Blitz" };
export const dynamic = "force-dynamic";

export default async function BlitzPage() {
  const user = await requireUser();
  const [week, personal] = await Promise.all([
    getLeaderboard("week", 10),
    prisma.blitzPlayer.findFirst({
      where: { userId: user.id, finishedAt: { not: null } },
      orderBy: { score: "desc" },
      select: { score: true, bestStreak: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Blitz"
        description={`Answer fast, keep your streak, don't run out of lives. ${BLITZ.questionSeconds} seconds a question, ${BLITZ.lives} lives, and a multiplier that grows every ${BLITZ.streakForMultiplierStep} correct answers in a row, up to x${BLITZ.maxMultiplier}.`}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardBody className="flex h-full flex-col gap-3">
            <Zap className="h-5 w-5 text-accent" />
            <div>
              <p className="text-sm font-semibold">Solo</p>
              <p className="mt-1 text-xs text-text-muted">
                Play until you run out of lives. Your best game counts for the weekly board.
              </p>
            </div>
            <form action={playSoloAction} className="mt-auto">
              <button type="submit" className={buttonClass("primary", "md")}>
                Play solo
              </button>
            </form>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex h-full flex-col gap-3">
            <Users className="h-5 w-5 text-accent" />
            <div>
              <p className="text-sm font-semibold">Create a room</p>
              <p className="mt-1 text-xs text-text-muted">
                Up to {BLITZ.maxPlayers} players race the same questions for{" "}
                {Math.round(BLITZ.roomSeconds / 60)} minutes. Share the code to invite friends.
              </p>
            </div>
            <form action={createRoomAction} className="mt-auto">
              <button type="submit" className={buttonClass("secondary", "md")}>
                Create room
              </button>
            </form>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex h-full flex-col gap-3">
            <Swords className="h-5 w-5 text-accent" />
            <div>
              <p className="text-sm font-semibold">Join a room</p>
              <p className="mt-1 text-xs text-text-muted">Got a code from a friend? Enter it here.</p>
            </div>
            <JoinForm />
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>This week&apos;s leaderboard</CardTitle>
            <span className="text-[11px] text-text-subtle">Resets Monday 00:00 UTC</span>
          </CardHeader>
          <div className="pt-3">
            <LeaderboardTable rows={week} highlightUserId={user.id} />
          </div>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Your best</CardTitle>
          </CardHeader>
          <CardBody className="space-y-2 pt-3 text-xs text-text-muted">
            <p>
              Best score:{" "}
              <span className="numeric font-semibold text-text-base">
                {personal?.score.toLocaleString("en-US") ?? "none yet"}
              </span>
            </p>
            <p>
              Best streak in that game:{" "}
              <span className="numeric font-semibold text-text-base">{personal?.bestStreak ?? 0}</span>
            </p>
            <p className="flex items-center gap-1.5 pt-2 text-[11px] text-text-subtle">
              <Heart className="h-3 w-3" /> A wrong answer or a timeout costs a life and resets
              your streak.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
