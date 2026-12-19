import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, Lock } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { FREE_LIMITS } from "@/lib/brand";
import { EXAM_BLUEPRINT } from "@/lib/domain/taxonomy";
import { moduleLabel } from "@/lib/exam-service";
import { Badge, buttonClass } from "@/components/ui";

export const metadata = {
  title: "Digital SAT practice tests",
  description: "Full-length, timed, adaptive Digital SAT practice tests with instant scoring.",
};
export const dynamic = "force-dynamic";

export default async function PracticeTestsPage() {
  if (await getCurrentUser()) redirect("/exam");
  const catalog = await getCatalog();
  const forms = Array.from({ length: catalog.practiceTests }, (_, i) => i + 1);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Digital SAT practice tests</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-muted">
        Each test follows the real structure: two Reading and Writing modules and two Math
        modules, timed, with the second module in each section chosen by how you did on the
        first. You get a score estimate and a skill-by-skill breakdown as soon as you finish.
      </p>

      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {forms.map((form) => {
          const free = form <= FREE_LIMITS.practiceTests;
          return (
            <div key={form} className="flex flex-col gap-4 rounded-[var(--radius-card)] border bg-surface p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">Practice Test {form}</p>
                  <p className="mt-0.5 text-[11px] text-text-subtle">
                    Both sections · 98 questions · 2 h 14 min
                  </p>
                </div>
                {free ? (
                  <Badge tone="correct">Free</Badge>
                ) : (
                  <Badge tone="accent">
                    <Lock className="h-3 w-3" /> Plus
                  </Badge>
                )}
              </div>
              <Link
                href={`/signup?next=${encodeURIComponent("/exam")}`}
                className={`${buttonClass(free ? "primary" : "secondary", "sm")} mt-auto self-start`}
              >
                {free ? "Take it free" : "Sign up to see plans"}
              </Link>
            </div>
          );
        })}
      </div>

      <div className="mt-14 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Clock className="h-4 w-4 text-accent" /> What is in each test
          </h2>
          <ul className="mt-4 divide-y rounded-[var(--radius-card)] border text-xs">
            {EXAM_BLUEPRINT.map((m) => (
              <li key={m.slot} className="flex justify-between px-4 py-2.5">
                <span className="text-text-muted">{moduleLabel(m.slot)}</span>
                <span className="numeric">
                  {m.questionCount} questions · {Math.round(m.durationSec / 60)} min
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="text-xs leading-relaxed text-text-muted">
          <h2 className="text-sm font-semibold text-text-base">About the scores</h2>
          <p className="mt-4">
            The College Board converts raw scores with tables made for each individual test form,
            and it does not publish them. Our totals are careful estimates, so use them to track
            your progress from test to test. Before test day, take at least one official practice
            test in the College Board&apos;s free Bluebook app.
          </p>
          <p className="mt-3">
            The number of tests grows as we add questions. We only list a test when the bank has
            enough questions to build it.
          </p>
        </div>
      </div>
    </div>
  );
}
