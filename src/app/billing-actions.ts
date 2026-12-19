"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  appUrl,
  ensureCustomer,
  priceIdFor,
  stripe,
  stripeConfigured,
} from "@/lib/billing";
import { isPaidStatus } from "@/lib/domain/entitlements";
import { PAID_PLANS, type PaidPlanId } from "@/lib/brand";
import { prisma } from "@/lib/db";

/** Send the user to Stripe Checkout for a plan. */
export async function checkoutAction(plan: PaidPlanId): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent("/pricing")}`);
  if (!PAID_PLANS.some((p) => p.id === plan)) redirect("/pricing");

  const price = priceIdFor(plan);
  if (!stripeConfigured() || !price) redirect("/pricing?error=unavailable");

  // Already subscribed: manage the existing plan instead of buying a second.
  const existing = await prisma.subscription.findUnique({ where: { userId: user.id } });
  if (existing && isPaidStatus(existing.status, existing.currentPeriodEnd, new Date())) {
    redirect("/settings#billing");
  }

  const customer = await ensureCustomer(user);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price, quantity: 1 }],
    allow_promotion_codes: true,
    success_url: `${appUrl()}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl()}/pricing`,
    subscription_data: { metadata: { userId: user.id } },
  });
  if (!session.url) redirect("/pricing?error=unavailable");
  redirect(session.url);
}

/** Stripe's hosted portal: change card, switch plan, cancel, download invoices. */
export async function billingPortalAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings");
  const sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
  if (!sub || !stripeConfigured()) redirect("/pricing");

  const portal = await stripe().billingPortal.sessions.create({
    customer: sub.stripeCustomerId,
    return_url: `${appUrl()}/settings`,
  });
  redirect(portal.url);
}
