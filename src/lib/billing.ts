import "server-only";
import Stripe from "stripe";
import { prisma } from "./db";
import { FREE_LIMITS, PAID_PLANS, type PaidPlanId } from "./brand";
import { isPaidStatus } from "./domain/entitlements";

/**
 * Billing.
 *
 * Stripe is the source of truth for who has paid. Our Subscription row is a
 * cache of it, written only by syncSubscription(), which the webhook and the
 * post-checkout return page both call. Access checks read the cache, never
 * the Stripe API, so a page render costs no network round trip.
 */

let client: Stripe | null = null;

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/** Created lazily so a build without Stripe keys still succeeds. */
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set.");
  client ??= new Stripe(key);
  return client;
}

export function priceIdFor(plan: PaidPlanId): string | null {
  const entry = PAID_PLANS.find((p) => p.id === plan);
  return entry ? (process.env[entry.envPrice] ?? null) : null;
}

export function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export interface Entitlements {
  plus: boolean;
  status: string;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  practiceTests: number | null; // null = unlimited
  bankQuestionsPerDay: number | null;
  aiTutor: boolean;
}

export async function getEntitlements(userId: string): Promise<Entitlements> {
  const [sub, user] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
  ]);

  // Admins get everything, so the owner can test paid features without paying.
  const plus =
    user?.role === "admin" ||
    (sub ? isPaidStatus(sub.status, sub.currentPeriodEnd, new Date()) : false);

  return {
    plus,
    status: sub?.status ?? "none",
    currentPeriodEnd: sub?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
    practiceTests: plus ? null : FREE_LIMITS.practiceTests,
    bankQuestionsPerDay: plus ? null : FREE_LIMITS.bankQuestionsPerDay,
    aiTutor: plus || FREE_LIMITS.aiTutor,
  };
}

/** Find or create the Stripe customer for a user. */
export async function ensureCustomer(user: {
  id: string;
  email: string;
  name: string | null;
}): Promise<string> {
  const existing = await prisma.subscription.findUnique({ where: { userId: user.id } });
  if (existing) return existing.stripeCustomerId;

  const customer = await stripe().customers.create({
    email: user.email,
    name: user.name ?? undefined,
    metadata: { userId: user.id },
  });

  await prisma.subscription.create({
    data: { userId: user.id, stripeCustomerId: customer.id },
  });
  return customer.id;
}

/**
 * Pull a customer's current subscription from Stripe and cache it. Safe to
 * call repeatedly and in any order, which matters because Stripe does not
 * guarantee webhook delivery order.
 */
export async function syncSubscription(customerId: string): Promise<void> {
  const row = await prisma.subscription.findUnique({
    where: { stripeCustomerId: customerId },
  });
  if (!row) return; // A customer we did not create. Ignore it.

  const list = await stripe().subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 10,
  });

  // Prefer a subscription that grants access; otherwise the most recent one.
  const ranked = [...list.data].sort((a, b) => {
    const score = (s: Stripe.Subscription) =>
      s.status === "active" || s.status === "trialing" ? 2 : s.status === "past_due" ? 1 : 0;
    return score(b) - score(a) || b.created - a.created;
  });
  const current = ranked[0];

  if (!current) {
    await prisma.subscription.update({
      where: { id: row.id },
      data: {
        status: "none",
        stripeSubscriptionId: null,
        priceId: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      },
    });
    return;
  }

  // Since the 2025 API versions the billing period lives on each item.
  const item = current.items.data[0];
  const periodEnd = item?.current_period_end ?? null;

  await prisma.subscription.update({
    where: { id: row.id },
    data: {
      status: current.status,
      stripeSubscriptionId: current.id,
      priceId: item?.price.id ?? null,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
      cancelAtPeriodEnd: current.cancel_at_period_end,
    },
  });
}

export interface DisplayPrice {
  id: PaidPlanId;
  label: string;
  amount: string;
  interval: string;
  /** False when the amount is the fallback from brand.ts, not from Stripe. */
  live: boolean;
  available: boolean;
}

export async function getDisplayPrices(): Promise<DisplayPrice[]> {
  return Promise.all(
    PAID_PLANS.map(async (plan) => {
      const priceId = process.env[plan.envPrice];
      const base = {
        id: plan.id,
        label: plan.label,
        interval: plan.interval,
        amount: plan.fallbackDisplay,
        live: false,
        available: Boolean(priceId) && stripeConfigured(),
      };
      if (!base.available || !priceId) return base;
      try {
        const price = await stripe().prices.retrieve(priceId);
        if (price.unit_amount == null) return base;
        const amount = new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: price.currency.toUpperCase(),
          minimumFractionDigits: price.unit_amount % 100 === 0 ? 0 : 2,
        }).format(price.unit_amount / 100);
        return {
          ...base,
          amount,
          interval: price.recurring?.interval ?? plan.interval,
          live: true,
        };
      } catch {
        return base;
      }
    }),
  );
}
