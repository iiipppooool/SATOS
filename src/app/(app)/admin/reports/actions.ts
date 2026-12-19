"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

/** The question is fine: dismiss its reports and put it back in circulation. */
export async function restoreQuestionAction(questionId: string): Promise<void> {
  await requireAdmin();
  await prisma.$transaction([
    prisma.questionReport.updateMany({
      where: { questionId, status: "open" },
      data: { status: "dismissed" },
    }),
    prisma.question.update({
      where: { id: questionId },
      data: { active: true, qaStatus: "human_reviewed" },
    }),
  ]);
  revalidatePath("/admin/reports");
}

/** The reports are right: keep the question out until it is fixed. */
export async function retireQuestionAction(questionId: string): Promise<void> {
  await requireAdmin();
  await prisma.$transaction([
    prisma.questionReport.updateMany({
      where: { questionId, status: "open" },
      data: { status: "upheld" },
    }),
    prisma.question.update({
      where: { id: questionId },
      data: { active: false, qaStatus: "quarantined" },
    }),
  ]);
  revalidatePath("/admin/reports");
}
