"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { vocabById } from "@/lib/content/vocabulary";
import { INITIAL_STATE, schedule } from "@/lib/domain/scheduling";
import { VOCAB_GRADES } from "@/lib/domain/vocab";

const Input = z.object({
  wordId: z.string().min(1),
  grade: z.enum(["again", "hard", "good", "easy"]),
});

export async function reviewWordAction(
  input: unknown,
): Promise<{ ok: boolean; error?: string; nextInDays?: number }> {
  const user = await requireUser();
  const parsed = Input.safeParse(input);
  if (!parsed.success || !vocabById(parsed.data.wordId)) {
    return { ok: false, error: "Unknown word." };
  }

  const existing = await prisma.vocabCard.findUnique({
    where: { userId_wordId: { userId: user.id, wordId: parsed.data.wordId } },
  });
  const now = new Date();
  const result = schedule(
    existing
      ? {
          intervalDays: existing.intervalDays,
          easeFactor: existing.easeFactor,
          repetitions: existing.repetitions,
          lapses: existing.lapses,
        }
      : INITIAL_STATE,
    VOCAB_GRADES[parsed.data.grade],
    now,
  );

  const data = {
    intervalDays: result.intervalDays,
    easeFactor: result.easeFactor,
    repetitions: result.repetitions,
    lapses: result.lapses,
    dueAt: result.dueAt,
    lastGrade: result.grade,
    reviewedAt: now,
  };

  await prisma.vocabCard.upsert({
    where: { userId_wordId: { userId: user.id, wordId: parsed.data.wordId } },
    create: { userId: user.id, wordId: parsed.data.wordId, ...data },
    update: data,
  });

  return { ok: true, nextInDays: result.intervalDays };
}
