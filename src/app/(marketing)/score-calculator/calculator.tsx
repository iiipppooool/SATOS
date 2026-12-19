"use client";

import { useMemo, useState } from "react";
import { calculateScore, moduleSize } from "@/lib/domain/calculator";
import type { ExamSlot } from "@/lib/domain/enums";
import { cn } from "@/lib/cn";

type Tier = "auto" | "easy" | "hard";

const MODULES: Array<{ slot: ExamSlot; label: string }> = [
  { slot: "rw1", label: "Reading and Writing, Module 1" },
  { slot: "rw2", label: "Reading and Writing, Module 2" },
  { slot: "math1", label: "Math, Module 1" },
  { slot: "math2", label: "Math, Module 2" },
];

function TierPicker({
  value,
  onChange,
  inferred,
  label,
}: {
  value: Tier;
  onChange: (t: Tier) => void;
  inferred: "easy" | "hard";
  label: string;
}) {
  const options: Array<{ v: Tier; text: string }> = [
    { v: "auto", text: `Work it out (${inferred === "hard" ? "harder" : "easier"})` },
    { v: "easy", text: "Easier" },
    { v: "hard", text: "Harder" },
  ];
  return (
    <fieldset>
      <legend className="text-[11px] text-text-subtle">{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={value === o.v}
            onClick={() => onChange(o.v)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
              value === o.v
                ? "border-accent bg-accent-soft text-accent"
                : "text-text-muted hover:bg-surface-hover",
            )}
          >
            {o.text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function ScoreCalculator() {
  const [raw, setRaw] = useState<Record<ExamSlot, number>>({
    rw1: 20,
    rw2: 20,
    math1: 16,
    math2: 16,
  });
  const [rwTier, setRwTier] = useState<Tier>("auto");
  const [mathTier, setMathTier] = useState<Tier>("auto");

  const result = useMemo(
    () => calculateScore({ ...raw, rwTier, mathTier }),
    [raw, rwTier, mathTier],
  );
  const inferred = useMemo(() => calculateScore(raw), [raw]);

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-5 rounded-[var(--radius-card)] border bg-surface p-5">
        {MODULES.map((m) => {
          const max = moduleSize(m.slot);
          return (
            <div key={m.slot}>
              <div className="flex items-baseline justify-between">
                <label htmlFor={`raw-${m.slot}`} className="text-xs font-medium text-text-base">
                  {m.label}
                </label>
                <span className="numeric text-xs text-text-muted">
                  <input
                    aria-label={`${m.label}, number correct`}
                    type="number"
                    min={0}
                    max={max}
                    value={raw[m.slot]}
                    onChange={(e) =>
                      setRaw((r) => ({
                        ...r,
                        [m.slot]: Math.min(max, Math.max(0, Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-12 rounded border bg-bg-sunken px-1.5 py-0.5 text-right"
                  />{" "}
                  / {max}
                </span>
              </div>
              <input
                id={`raw-${m.slot}`}
                type="range"
                min={0}
                max={max}
                value={raw[m.slot]}
                onChange={(e) => setRaw((r) => ({ ...r, [m.slot]: Number(e.target.value) }))}
                className="mt-2 w-full accent-[var(--accent)]"
              />
            </div>
          );
        })}
        <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
          <TierPicker
            label="Second R&W module you saw"
            value={rwTier}
            onChange={setRwTier}
            inferred={inferred.rwTier}
          />
          <TierPicker
            label="Second Math module you saw"
            value={mathTier}
            onChange={setMathTier}
            inferred={inferred.mathTier}
          />
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border bg-surface p-5" aria-live="polite">
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-subtle">
          Estimated total
        </p>
        <p className="numeric mt-1 text-5xl font-semibold tracking-tight text-accent">
          {result.total ?? "--"}
        </p>
        <p className="mt-1 text-xs text-text-muted">out of 1600</p>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t pt-4">
          <div>
            <dt className="text-[11px] text-text-subtle">Reading and Writing</dt>
            <dd className="numeric mt-0.5 text-2xl font-semibold">{result.rwScaled ?? "--"}</dd>
            <dd className="text-[11px] text-text-subtle">
              {result.rwTier === "hard" ? "Harder" : "Easier"} second module
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-subtle">Math</dt>
            <dd className="numeric mt-0.5 text-2xl font-semibold">{result.mathScaled ?? "--"}</dd>
            <dd className="text-[11px] text-text-subtle">
              {result.mathTier === "hard" ? "Harder" : "Easier"} second module
            </dd>
          </div>
        </dl>
        {(result.rwTier === "easy" && result.rwScaled === 650) ||
        (result.mathTier === "easy" && result.mathScaled === 650) ? (
          <p className="mt-4 rounded-[var(--radius-control)] bg-warning-soft px-3 py-2 text-[11px] leading-relaxed text-warning">
            A section is at the easier route&apos;s ceiling. Getting more first-module questions
            right, so you reach the harder module, is what unlocks a higher score.
          </p>
        ) : null}
        <p className="mt-4 text-[11px] leading-relaxed text-text-subtle">
          Estimate only. Real scores use per-test conversion tables that are not published.
        </p>
      </div>
    </div>
  );
}
