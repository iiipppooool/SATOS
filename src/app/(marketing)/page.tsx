import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  Check,
  Clock,
  Library,
  Sparkles,
  Swords,
} from "lucide-react";
import { BRAND, FREE_FEATURES, upcomingSatDates } from "@/lib/brand";
import { getCatalog, type Catalog } from "@/lib/catalog";
import { buttonClass } from "@/components/ui";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: Clock,
    title: "Full-length adaptive tests",
    body: "Four timed modules with the real two-stage routing: how you do on module 1 decides whether module 2 is the easier or harder version.",
  },
  {
    icon: Library,
    title: "Question bank by skill",
    body: "Every question is tagged to one of the Digital SAT's skills and rated by difficulty, with a worked explanation and the trap in each wrong answer.",
  },
  {
    icon: Swords,
    title: "Blitz, solo or head to head",
    body: "Fast rounds with three lives and a streak multiplier. Make a room, send the code to friends, and race the same questions live.",
  },
  {
    icon: Sparkles,
    title: "An AI tutor for your mistakes",
    body: "Ask why your answer was wrong and get a reply about your reasoning, not just the right letter.",
  },
  {
    icon: BookOpen,
    title: "Vocabulary that sticks",
    body: "Flashcards with spaced repetition, each word shown in a sentence, aimed at Words in Context questions.",
  },
  {
    icon: CalendarDays,
    title: "A plan that fits your week",
    body: "Tell it your test date and how much time you have. It schedules practice, review and full tests up to the day.",
  },
];

const FAQ = [
  {
    q: "Are these real SAT questions?",
    a: `No. Every question on ${BRAND.name} is original, written to the College Board's published Digital SAT specification for skills, formats and difficulty. Official practice tests are free in the College Board's Bluebook app, and you should take at least one before test day.`,
  },
  {
    q: "How accurate are the scores?",
    a: "They are estimates. The College Board equates each real test form with data we do not have, so no third-party test can give you your exact score. Treat the number as a direction of travel and confirm it with an official Bluebook test.",
  },
  {
    q: "What is free?",
    a: `Blitz, vocabulary, the daily question, the score calculator, the study plan, one full practice test and a daily allowance of question bank practice. Plus removes the limits and adds the AI tutor.`,
  },
  {
    q: "Can I cancel?",
    a: "Yes, at any time from Settings. You keep Plus until the end of the period you paid for.",
  },
];

function Countdown() {
  const dates = upcomingSatDates();
  if (dates.length === 0) return null;
  return (
    <p className="numeric text-xs text-text-muted">
      {dates
        .map(
          (d) =>
            `${d.at.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} SAT in ${d.days} ${d.days === 1 ? "day" : "days"}`,
        )
        .join(" · ")}
    </p>
  );
}

function SampleQuestion() {
  // A hand-made illustration of the question screen, not taken from the bank.
  const choices = [
    { label: "A", text: "x = 2", state: "idle" },
    { label: "B", text: "x = 4", state: "correct" },
    { label: "C", text: "x = 6", state: "idle" },
    { label: "D", text: "x = 8", state: "idle" },
  ];
  return (
    <div className="rounded-[var(--radius-card)] border bg-surface p-5 shadow-[var(--shadow-popover)]">
      <div className="mb-4 flex items-center justify-between text-[11px] text-text-subtle">
        <span>Math · Linear equations · Medium</span>
        <span className="numeric">0:41</span>
      </div>
      <p className="text-sm leading-relaxed text-text-base">
        If 3(x − 1) + 5 = 2x + 6, what is the value of x?
      </p>
      <ul className="mt-4 space-y-2">
        {choices.map((c) => (
          <li
            key={c.label}
            className={
              c.state === "correct"
                ? "flex items-center gap-3 rounded-[var(--radius-control)] border border-[var(--correct)] bg-correct-soft px-3 py-2 text-sm"
                : "flex items-center gap-3 rounded-[var(--radius-control)] border px-3 py-2 text-sm text-text-muted"
            }
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold">
              {c.label}
            </span>
            {c.text}
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-[var(--radius-control)] bg-bg-sunken p-3 text-xs leading-relaxed text-text-muted">
        <span className="font-medium text-text-base">Why: </span>
        Expand to 3x − 3 + 5 = 2x + 6, so 3x + 2 = 2x + 6 and x = 4. Choice A comes from
        forgetting to distribute the 3 to the −1.
      </div>
    </div>
  );
}

function Stats({ catalog }: { catalog: Catalog }) {
  const items = [
    { value: catalog.questions.toLocaleString("en-US"), label: "original questions" },
    {
      value: String(catalog.practiceTests),
      label: catalog.practiceTests === 1 ? "full-length practice test" : "full-length practice tests",
    },
    { value: String(catalog.vocabularyWords), label: "vocabulary words" },
  ];
  return (
    <dl className="grid grid-cols-3 gap-4 border-y py-6">
      {items.map((item) => (
        <div key={item.label} className="text-center">
          <dt className="sr-only">{item.label}</dt>
          <dd>
            <span className="numeric block text-2xl font-semibold tracking-tight text-text-base sm:text-3xl">
              {item.value}
            </span>
            <span className="mt-1 block text-[11px] text-text-muted sm:text-xs">{item.label}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function LandingPage() {
  let catalog: Catalog | null = null;
  try {
    catalog = await getCatalog();
  } catch {
    // Database not reachable: the page still renders, without the numbers.
  }

  return (
    <div>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
        <div>
          <Countdown />
          <h1 className="mt-4 text-4xl font-semibold leading-[1.08] tracking-tight text-text-base sm:text-5xl">
            Find out where your SAT points are.{" "}
            <span className="text-accent">Then go and get them.</span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-text-muted sm:text-base">
            Full-length adaptive practice tests, a question bank sorted by skill, and explanations
            that show the trap you fell into. Start free, no card needed.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/signup" className={buttonClass("primary", "lg")}>
              Start practising free <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/score-calculator" className={buttonClass("secondary", "lg")}>
              <Calculator className="h-4 w-4" /> Score calculator
            </Link>
          </div>
          <ul className="mt-7 space-y-2 text-sm text-text-muted">
            {FREE_FEATURES.slice(0, 3).map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> {f}
              </li>
            ))}
          </ul>
        </div>
        <SampleQuestion />
      </section>

      {catalog ? (
        <section className="mx-auto max-w-4xl px-4 sm:px-6">
          <Stats catalog={catalog} />
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight">Everything you need to prepare</h2>
        <p className="mt-2 max-w-2xl text-sm text-text-muted">
          Built around how the Digital SAT actually works, not around a textbook.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-[var(--radius-card)] border bg-surface p-5">
              <Icon className="h-5 w-5 text-accent" />
              <h3 className="mt-3 text-sm font-semibold text-text-base">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y bg-bg-elevated">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              {
                t: "Take a full test",
                d: "Get a baseline under real timing, with the adaptive second module.",
              },
              {
                t: "See what it cost you",
                d: "Your report breaks the score down by skill, so you know which topics to drill first.",
              },
              {
                t: "Drill, then retest",
                d: "Practise those skills in the bank and in Blitz, then take the next test to check you moved.",
              },
            ].map((step, i) => (
              <li key={step.t}>
                <span className="numeric flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-sm font-semibold">{step.t}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-text-muted">{step.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
        <div className="mt-8 divide-y rounded-[var(--radius-card)] border">
          {FAQ.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none text-sm font-medium text-text-base">
                <span className="flex items-center justify-between gap-4">
                  {item.q}
                  <span className="text-text-subtle transition-transform group-open:rotate-45">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 text-xs leading-relaxed text-text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="rounded-[var(--radius-card)] border bg-accent-soft px-6 py-12 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-text-base">
            Your first practice test is free.
          </h2>
          <p className="mt-2 text-sm text-text-muted">
            Find out where you stand in a little over two hours.
          </p>
          <Link href="/signup" className={`${buttonClass("primary", "lg")} mt-6`}>
            Create a free account <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
