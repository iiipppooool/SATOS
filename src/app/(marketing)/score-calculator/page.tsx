import { ScoreCalculator } from "./calculator";

export const metadata = {
  title: "Digital SAT score calculator",
  description:
    "Turn raw module scores into an estimated Digital SAT score, including the adaptive second module.",
};

export default function ScoreCalculatorPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Digital SAT score calculator</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-muted">
        Enter how many questions you got right in each module. The calculator works out which
        second module you would have been routed to and gives an estimated section and total
        score, using the same scoring as our practice tests.
      </p>
      <ScoreCalculator />
      <div className="mt-12 grid gap-8 text-xs leading-relaxed text-text-muted md:grid-cols-2">
        <div>
          <h2 className="text-sm font-semibold text-text-base">How the Digital SAT is scored</h2>
          <p className="mt-3">
            Each section has two modules. Everyone gets the same kind of first module. How well
            you do on it decides whether your second module is the easier or the harder version,
            and only the harder route can reach the top of the 200 to 800 range. Your section
            score depends on how many you got right and which route you were on.
          </p>
          <p className="mt-3">
            A few questions in each module are unscored trial questions. You cannot tell which
            ones they are, so enter every question you got right. The calculator allows for them.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-text-base">How accurate is this?</h2>
          <p className="mt-3">
            It is an estimate. The College Board converts raw scores with tables made for each
            test form, weighted by the difficulty of the questions you got right, and those tables
            are not published. Two students with the same raw scores can get different real scores,
            so treat this as a rough guide rather than a prediction. If you have taken an official
            Bluebook test, its score report is the better guide.
          </p>
        </div>
      </div>
    </div>
  );
}
