import "server-only";
import { prisma } from "./db";
import { hashString } from "./domain/forms";
import { utcDay } from "./domain/entitlements";
import { currentStreak } from "./domain/streak";

/**
 * The daily question: one multiple-choice question per UTC day, the same for
 * everyone. Chosen by hashing the date over a stably ordered pool, so it needs
 * no scheduled job and no stored state.
 */
export async function dailyQuestionId(day: string = utcDay(new Date())): Promise<string | null> {
  const pool = await prisma.question.findMany({
    where: { active: true, format: "mcq" },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  if (pool.length === 0) return null;
  return pool[hashString(`daily:${day}`) % pool.length]!.id;
}

export async function dailyStreak(userId: string, today: string = utcDay(new Date())) {
  const rows = await prisma.dailyAnswer.findMany({
    where: { userId },
    select: { day: true },
    orderBy: { day: "desc" },
    take: 400,
  });
  return currentStreak(
    rows.map((r) => r.day),
    today,
  );
}
