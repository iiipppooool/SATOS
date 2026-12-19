"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dailyQuestionId, dailyStreak } from "@/lib/daily";
import { utcDay } from "@/lib/domain/entitlements";
import { getQuestionReveal, type QuestionReveal } from "@/lib/question-view";

export interface DailyResult {
  ok: boolean;
  error?: string;
  correct?: boolean;
  reveal?: QuestionReveal;
  /** Only for signed-in users. */
  streak?: number;
}

const Input = z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), choiceId: z.string().min(1) });

export async function answerDailyAction(input: unknown): Promise<DailyResult> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Could not read that answer." };

  // Only today's question can be answered, so a stale tab cannot log a day it
  // did not actually do.
  const today = utcDay(new Date());
  if (parsed.data.day !== today) {
    return { ok: false, error: "A new daily question is out. Reload the page to see it." };
  }

  const questionId = await dailyQuestionId(today);
  if (!questionId) return { ok: false, error: "No daily question today." };

  const choice = await prisma.choice.findFirst({
    where: { id: parsed.data.choiceId, questionId },
    select: { isCorrect: true },
  });
  if (!choice) return { ok: false, error: "That answer is not part of today's question." };

  const reveal = await getQuestionReveal(questionId);
  if (!reveal) return { ok: false, error: "Could not load the explanation." };

  const user = await getCurrentUser();
  let streak: number | undefined;
  if (user) {
    // First answer of the day is the one that counts.
    await prisma.dailyAnswer.upsert({
      where: { userId_day: { userId: user.id, day: today } },
      create: { userId: user.id, day: today, questionId, correct: choice.isCorrect },
      update: {},
    });
    streak = await dailyStreak(user.id, today);
  }

  return { ok: true, correct: choice.isCorrect, reveal, streak };
}
