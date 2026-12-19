import "server-only";
import { prisma } from "./db";
import { getEntitlements } from "./billing";
import { remainingToday, startOfUtcDay } from "./domain/entitlements";

/** Question-bank answers today (UTC). Exam answers do not count. */
export async function bankAnsweredToday(userId: string, now: Date = new Date()): Promise<number> {
  return prisma.attempt.count({
    where: {
      userId,
      createdAt: { gte: startOfUtcDay(now) },
      session: { kind: { not: "exam" } },
    },
  });
}

/** Remaining bank questions today, or null for unlimited. */
export async function bankRemaining(userId: string): Promise<number | null> {
  const entitlements = await getEntitlements(userId);
  if (entitlements.bankQuestionsPerDay === null) return null;
  return remainingToday(entitlements.bankQuestionsPerDay, await bankAnsweredToday(userId));
}
