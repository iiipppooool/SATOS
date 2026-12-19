import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { REPORT_REASONS, type ReportReason } from "@/lib/domain/reports";
import { Badge, Card, CardBody, EmptyState, SectionHeading, buttonClass } from "@/components/ui";
import { restoreQuestionAction, retireQuestionAction } from "./actions";

export const metadata = { title: "Reported questions" };
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  await requireAdmin();

  const questions = await prisma.question.findMany({
    where: { OR: [{ qaStatus: "quarantined" }, { reports: { some: { status: "open" } } }] },
    include: {
      choices: { orderBy: { order: "asc" } },
      skill: { select: { name: true } },
      reports: { where: { status: "open" }, orderBy: { createdAt: "desc" } },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Reported questions"
        description="Questions students have flagged. Three reports, or one from an admin, take a question out of circulation until you decide here."
      />
      {questions.length === 0 ? (
        <EmptyState title="Nothing to review" description="No open reports and nothing quarantined." />
      ) : (
        questions.map((q) => (
          <Card key={q.id}>
            <CardBody className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-subtle">
                <span>{q.skill.name}</span>
                <span>· difficulty {q.difficulty}</span>
                {q.generatorId ? <span>· {q.generatorId}@{q.generatorVersion}</span> : null}
                {q.active ? <Badge>Live</Badge> : <Badge tone="wrong">Quarantined</Badge>}
              </div>
              {q.stimulus ? (
                <p className="whitespace-pre-line rounded bg-bg-sunken p-3 text-xs">{q.stimulus}</p>
              ) : null}
              <p className="text-sm">{q.stem}</p>
              {q.choices.length ? (
                <ul className="space-y-1 text-xs">
                  {q.choices.map((c) => (
                    <li key={c.id} className={c.isCorrect ? "font-semibold text-correct" : "text-text-muted"}>
                      {c.label}. {c.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-correct">Accepted: {q.acceptedAnswers}</p>
              )}
              <p className="whitespace-pre-line text-xs text-text-muted">{q.explanation}</p>
              <ul className="space-y-1 border-t pt-3 text-xs">
                {q.reports.map((r) => (
                  <li key={r.id}>
                    <span className="font-medium">{REPORT_REASONS[r.reason as ReportReason] ?? r.reason}</span>
                    {r.note ? <span className="text-text-muted">: {r.note}</span> : null}
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <form action={restoreQuestionAction.bind(null, q.id)}>
                  <button className={buttonClass("secondary", "sm")}>Question is fine, restore</button>
                </form>
                <form action={retireQuestionAction.bind(null, q.id)}>
                  <button className={buttonClass("danger", "sm")}>Reports are right, keep it out</button>
                </form>
              </div>
            </CardBody>
          </Card>
        ))
      )}
    </div>
  );
}
