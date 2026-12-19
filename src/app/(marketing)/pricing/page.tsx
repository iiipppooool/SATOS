import Link from "next/link";
import { Check } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDisplayPrices, getEntitlements } from "@/lib/billing";
import { FREE_FEATURES, PAID_FEATURES, PLAN_NAME } from "@/lib/brand";
import { checkoutAction } from "@/app/billing-actions";
import { Badge, Notice, buttonClass } from "@/components/ui";

export const metadata = {
  title: "Pricing",
  description: "Start free. Upgrade for every practice test, unlimited questions and the AI tutor.",
};
export const dynamic = "force-dynamic";

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; from?: string }>;
}) {
  const params = await searchParams;
  const [prices, user] = await Promise.all([getDisplayPrices(), getCurrentUser()]);
  const entitlements = user ? await getEntitlements(user.id) : null;
  const anyLive = prices.some((p) => p.available);

  const monthly = prices.find((p) => p.id === "monthly");
  const yearly = prices.find((p) => p.id === "yearly");

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <h1 className="text-center text-3xl font-semibold tracking-tight">Simple pricing</h1>
      <p className="mx-auto mt-3 max-w-xl text-center text-sm text-text-muted">
        Start free and stay free as long as you like. Upgrade when you want every test and no
        limits. Cancel any time.
      </p>

      {params.error === "unavailable" || !anyLive ? (
        <Notice tone="warning" className="mx-auto mt-6 max-w-xl text-center">
          Online payments are not switched on yet. Everything free works now.
        </Notice>
      ) : null}
      {params.from && entitlements && !entitlements.plus ? (
        <Notice tone="accent" className="mx-auto mt-6 max-w-xl text-center">
          {params.from === "tests"
            ? "That practice test is part of Plus."
            : params.from === "bank"
              ? "Plus removes the daily question limit."
              : params.from === "tutor"
                ? "The AI tutor is part of Plus."
                : "That feature is part of Plus."}
        </Notice>
      ) : null}

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <div className="flex flex-col rounded-[var(--radius-card)] border bg-surface p-6">
          <p className="text-sm font-semibold">{PLAN_NAME.free}</p>
          <p className="numeric mt-3 text-4xl font-semibold tracking-tight">$0</p>
          <p className="text-xs text-text-subtle">forever</p>
          <ul className="mt-6 flex-1 space-y-2 text-sm text-text-muted">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-text-subtle" /> {f}
              </li>
            ))}
          </ul>
          <Link
            href={user ? "/dashboard" : "/signup"}
            className={`${buttonClass("secondary", "md")} mt-6`}
          >
            {user ? "Go to your dashboard" : "Start free"}
          </Link>
        </div>

        <div className="flex flex-col rounded-[var(--radius-card)] border border-accent bg-surface p-6">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{PLAN_NAME.paid}</p>
            {entitlements?.plus ? <Badge tone="correct">Your plan</Badge> : null}
          </div>
          <p className="numeric mt-3 text-4xl font-semibold tracking-tight">
            {monthly?.amount}
            <span className="text-sm font-normal text-text-subtle">/{monthly?.interval}</span>
          </p>
          {yearly ? (
            <p className="text-xs text-text-subtle">
              or {yearly.amount} a {yearly.interval}
            </p>
          ) : null}
          <ul className="mt-6 flex-1 space-y-2 text-sm text-text-muted">
            <li className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> Everything in Free
            </li>
            {PAID_FEATURES.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> {f}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            {entitlements?.plus ? (
              <Link href="/settings#billing" className={buttonClass("secondary", "md")}>
                Manage subscription
              </Link>
            ) : (
              prices.map((price) => (
                <form key={price.id} action={checkoutAction.bind(null, price.id)}>
                  <button
                    type="submit"
                    disabled={!price.available}
                    className={buttonClass(price.id === "monthly" ? "primary" : "secondary", "md")}
                  >
                    {price.label} · {price.amount}
                  </button>
                </form>
              ))
            )}
          </div>
          {!monthly?.live && anyLive ? (
            <p className="mt-2 text-[11px] text-text-subtle">
              Final price is shown at checkout.
            </p>
          ) : null}
        </div>
      </div>

      <p className="mx-auto mt-8 max-w-xl text-center text-[11px] leading-relaxed text-text-subtle">
        Payments are handled by Stripe; we never see your card details. You can cancel from
        Settings and keep {PLAN_NAME.paid} until the end of the period you paid for.
      </p>
    </div>
  );
}
