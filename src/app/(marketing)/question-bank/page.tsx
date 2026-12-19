import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { DOMAINS } from "@/lib/domain/taxonomy";
import { SECTION_LABEL, type Section } from "@/lib/domain/enums";
import { FREE_LIMITS } from "@/lib/brand";
import { buttonClass } from "@/components/ui";

export const metadata = {
  title: "SAT question bank",
  description: "Digital SAT practice questions by skill and difficulty, with worked explanations.",
};
export const dynamic = "force-dynamic";

export default async function QuestionBankPage() {
  if (await getCurrentUser()) redirect("/practice");

  const counts = await prisma.question.groupBy({
    by: ["skillId"],
    where: { active: true },
    _count: { _all: true },
  });
  const bySkill = new Map(counts.map((c) => [c.skillId, c._count._all]));
  const total = counts.reduce((sum, c) => sum + c._count._all, 0);

  const sections: Section[] = ["reading_writing", "math"];

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">SAT question bank</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-muted">
        {total.toLocaleString("en-US")} original questions, each tagged to a Digital SAT skill and
        rated for difficulty. Every one comes with a worked explanation and the reason each wrong
        answer is tempting. Free accounts get {FREE_LIMITS.bankQuestionsPerDay} questions a day.
      </p>
      <Link
        href={`/signup?next=${encodeURIComponent("/practice")}`}
        className={`${buttonClass("primary", "md")} mt-6`}
      >
        Start practising free
      </Link>

      <div className="mt-12 grid gap-8 lg:grid-cols-2">
        {sections.map((section) => {
          const domains = DOMAINS.filter((d) => d.section === section);
          const sectionTotal = domains.reduce(
            (sum, d) => sum + d.skills.reduce((s, k) => s + (bySkill.get(k.id) ?? 0), 0),
            0,
          );
          return (
            <section key={section}>
              <h2 className="flex items-baseline justify-between text-sm font-semibold">
                {SECTION_LABEL[section]}
                <span className="numeric text-xs font-normal text-text-subtle">{sectionTotal}</span>
              </h2>
              <div className="mt-4 space-y-4">
                {domains.map((domain) => {
                  const domainTotal = domain.skills.reduce(
                    (s, k) => s + (bySkill.get(k.id) ?? 0),
                    0,
                  );
                  return (
                    <div key={domain.id} className="rounded-[var(--radius-card)] border bg-surface">
                      <div className="flex items-baseline justify-between border-b px-4 py-2.5">
                        <span className="text-xs font-medium">{domain.name}</span>
                        <span className="numeric text-xs text-text-subtle">{domainTotal}</span>
                      </div>
                      <ul className="divide-y">
                        {domain.skills.map((skill) => (
                          <li
                            key={skill.id}
                            className="flex items-baseline justify-between px-4 py-2 text-xs"
                          >
                            <span className="text-text-muted">{skill.name}</span>
                            <span className="numeric text-text-subtle">
                              {bySkill.get(skill.id) ?? 0}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
