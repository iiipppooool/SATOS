"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { REPORT_REASONS, shouldQuarantine } from "@/lib/domain/reports";

const Input = z.object({
  questionId: z.string().min(1),
  reason: z.enum(Object.keys(REPORT_REASONS) as [keyof typeof REPORT_REASONS, ...Array<keyof typeof REPORT_REASONS>]),
  note: z.string().trim().max(1000).optional(),
});

export async function reportQuestionAction(
  input: unknown,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in to report a question." };
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose a reason." };

  const exists = await prisma.question.findUnique({
    where: { id: parsed.data.questionId },
    select: { id: true },
  });
  if (!exists) return { ok: false, error: "Question not found." };

  // One report per user per question; a second click updates the first.
  await prisma.questionReport.upsert({
    where: { questionId_userId: { questionId: exists.id, userId: user.id } },
    create: {
      questionId: exists.id,
      userId: user.id,
      reason: parsed.data.reason,
      note: parsed.data.note || null,
    },
    update: { reason: parsed.data.reason, note: parsed.data.note || null, status: "open" },
  });

  const open = await prisma.questionReport.count({
    where: { questionId: exists.id, status: "open" },
  });
  if (shouldQuarantine(open, user.role === "admin")) {
    await prisma.question.update({
      where: { id: exists.id },
      data: { active: false, qaStatus: "quarantined" },
    });
  }
  return { ok: true };
}
