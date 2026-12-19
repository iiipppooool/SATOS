import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EXAM_BLUEPRINT, SECTION_BREAK_SEC, operationalCount } from "@/lib/domain/taxonomy";
import { moduleLabel, sprShareNote } from "@/lib/exam-service";
import { ExamLauncher } from "./launcher";
import { abandonExamAction, startFormAction } from "./actions";
import { getCatalog } from "@/lib/catalog";
import { getEntitlements } from "@/lib/billing";
import { canStartForm, formFromConfig } from "@/lib/domain/forms";
import { Lock } from "lucide-react";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  KeyValue,
  Notice,
  SectionHeading,
  buttonClass,
} from "@/components/ui";

export const metadata = { title: "Practice tests" };
export const dynamic = "force-dynamic";

export default async function ExamPage() {
  const user = await requireUser();

  const [open, history, catalog, entitlements, formRuns] = await Promise.all([
    prisma.examAttempt.findFirst({
      where: { userId: user.id, finishedAt: null, abandoned: false },
      select: { id: true, label: true, startedAt: true },
    }),
    prisma.examAttempt.findMany({
      where: { userId: user.id, finishedAt: { not: null }, abandoned: false },
      orderBy: { startedAt: "desc" },
      take: 10,
      include: { modules: { orderBy: { order: "asc" } } },
    }),
    getCatalog(),
    getEntitlements(user.id),
    prisma.examAttempt.findMany({
      where: { userId: user.id, abandoned: false },
      select: { total: true, finishedAt: true, session: { select: { config: true } } },
    }),
  ]);

  // Best finished total per numbered test, and which test is in progress.
  const bestByForm = new Map<number, number>();
  let openForm: number | null = null;
  for (const run of formRuns) {
    const form = formFromConfig(run.session?.config)?.form;
    if (!form) continue;
    if (!run.finishedAt) openForm = form;
    else if (run.total !== null) bestByForm.set(form, Math.max(bestByForm.get(form) ?? 0, run.total));
  }

  const forms = Array.from({ length: catalog.practiceTests }, (_, i) => i + 1);

  const best = history.reduce<number | null>(
    (max, exam) => (exam.total !== null && (max === null || exam.total > max) ? exam.total : max),
    null,
  );

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Practice tests"
        description="Full-length Digital SAT practice: two Reading and Writing modules, two Math modules, real timing, and the routing that decides whether your second module is the easier or the harder one. Each numbered test is the same set of questions for everyone, so your scores are comparable."
      />

      {open ? (
        <Card className="border-accent">
          <CardBody className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-text-base">You have an exam in progress</p>
              <p className="mt-0.5 text-[11px] text-text-subtle">
                Started{" "}
                {open.startedAt.toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <div className="flex gap-2">
              <Link href={`/exam/${open.id}`} className={buttonClass("primary", "sm")}>
                Resume exam
              </Link>
              {/* Without this an abandoned sitting blocks every future exam. */}
              <form action={abandonExamAction.bind(null, open.id)}>
                <button type="submit" id="abandon-exam" className={buttonClass("ghost", "sm")}>
                  Abandon it
                </button>
              </form>
            </div>
          </CardBody>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {forms.map((form) => {
          const allowed = canStartForm(form, entitlements.practiceTests);
          const bestTotal = bestByForm.get(form);
          return (
            <Card key={form} className={openForm === form ? "border-accent" : undefined}>
              <CardBody className="flex h-full flex-col gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-text-base">Practice Test {form}</p>
                    <p className="mt-0.5 text-[11px] text-text-subtle">
                      Both sections · 98 questions · 2 h 14 min
                    </p>
                  </div>
                  {!allowed ? (
                    <Badge tone="accent">
                      <Lock className="h-3 w-3" /> Plus
                    </Badge>
                  ) : openForm === form ? (
                    <Badge tone="warning">In progress</Badge>
                  ) : bestTotal ? (
                    <Badge tone="correct">Best {bestTotal}</Badge>
                  ) : (
                    <Badge>Not started</Badge>
                  )}
                </div>
                <div className="mt-auto">
                  {!allowed ? (
                    <Link href="/pricing?from=tests" className={buttonClass("secondary", "sm")}>
                      Unlock with Plus
                    </Link>
                  ) : (
                    <form action={startFormAction.bind(null, form)}>
                      <button
                        type="submit"
                        disabled={Boolean(open) && openForm !== form}
                        className={buttonClass("primary", "sm")}
                      >
                        {openForm === form ? "Resume" : bestTotal ? "Retake" : "Start test"}
                      </button>
                    </form>
                  )}
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>

      <p className="text-[11px] leading-relaxed text-text-subtle">
        Best simulated total so far: {best ?? "none yet"}. New tests are added automatically as the
        question bank grows. Scores are estimates; see below for why.
      </p>

      {entitlements.plus ? (
        <ExamLauncher hasOpenExam={Boolean(open)} />
      ) : (
        <Notice tone="accent">
          <span className="font-medium">Section tests are part of Plus.</span> Take a single
          Reading and Writing or Math section, or one 32-minute module, whenever you have less
          time.{" "}
          <Link href="/pricing?from=tests" className="underline">
            See Plus
          </Link>
        </Notice>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>What these tests reproduce</CardTitle>
            </div>
          </CardHeader>
          <CardBody className="pt-3">
            {EXAM_BLUEPRINT.map((module) => (
              <KeyValue key={module.slot} label={moduleLabel(module.slot)}>
                {module.questionCount} questions · {Math.round(module.durationSec / 60)} min
              </KeyValue>
            ))}
            <KeyValue label="Break between sections">
              {Math.round(SECTION_BREAK_SEC / 60)} minutes
            </KeyValue>
            <KeyValue label="Scored questions">
              {operationalCount("reading_writing")} R&W, {operationalCount("math")} Math
            </KeyValue>
            <p className="mt-3 text-[11px] leading-relaxed text-text-subtle">
              {sprShareNote()} Module two&apos;s difficulty is chosen from your performance on
              module one, which is how the real multistage test works.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>What it cannot reproduce</CardTitle>
            </div>
          </CardHeader>
          <CardBody className="space-y-2 pt-3 text-xs leading-relaxed text-text-muted">
            <p>
              <span className="font-medium text-text-base">Equating.</span> Real scores come from
              per-form conversion tables that College Board does not publish. The total here is a
              shaped estimate, and it is labelled as one everywhere it appears.
            </p>
            <p>
              <span className="font-medium text-text-base">The real item pool.</span> These are
              questions written for this platform, matched to the published blueprint. They are
              not retired exam questions, because those are not released.
            </p>
            <p>
              <span className="font-medium text-text-base">The routing cut score.</span> The
              threshold for the harder second module is not published. This uses two-thirds of the
              first module, which is the figure most published analyses converge on.
            </p>
          </CardBody>
        </Card>
      </div>

      {history.length > 0 ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Past exams</CardTitle>
            </div>
          </CardHeader>
          <CardBody className="pt-3">
            <ul className="divide-y">
              {history.map((exam) => {
                const hardModules = exam.modules.filter((m) => m.tier === "hard").length;
                return (
                  <li key={exam.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text-base">{exam.label}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-text-subtle">
                          {exam.startedAt.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        {hardModules > 0 ? (
                          <Badge tone="accent">
                            Routed to the harder module {hardModules === 2 ? "twice" : "once"}
                          </Badge>
                        ) : (
                          <Badge tone="neutral">Easier second modules</Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="numeric text-sm font-semibold text-text-base">
                          {exam.total ?? "--"}
                        </p>
                        <p className="text-[10px] text-text-subtle">
                          {exam.rwScaled ?? "--"} / {exam.mathScaled ?? "--"}
                        </p>
                      </div>
                      <Link href={`/exam/${exam.id}`} className={buttonClass("ghost", "sm")}>
                        Review
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
