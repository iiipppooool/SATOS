import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getEntitlements, stripe, stripeConfigured, syncSubscription } from "@/lib/billing";
import { prisma } from "@/lib/db";
import { PAID_FEATURES, PLAN_NAME } from "@/lib/brand";
import { Card, CardBody, Notice, buttonClass } from "@/components/ui";

export const metadata = { title: "Welcome to Plus" };
export const dynamic = "force-dynamic";

export default async function BillingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const user = await requireUser();
  const sessionId = (await searchParams).session_id;
  if (!sessionId || !stripeConfigured()) redirect("/pricing");

  // Sync now rather than waiting for the webhook, so access is immediate.
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  const sub = await prisma.subscription.findUnique({ where: { userId: user.id } });
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (sub && customer === sub.stripeCustomerId) await syncSubscription(customer);

  const entitlements = await getEntitlements(user.id);

  return (
    <div className="mx-auto max-w-lg py-10">
      <Card>
        <CardBody className="space-y-4">
          {entitlements.plus ? (
            <>
              <h1 className="text-xl font-semibold tracking-tight">You&apos;re on {PLAN_NAME.paid}.</h1>
              <ul className="space-y-1.5 text-sm text-text-muted">
                {PAID_FEATURES.map((f) => (
                  <li key={f}>· {f}</li>
                ))}
              </ul>
              <Link href="/exam" className={buttonClass("primary", "md")}>
                Go to practice tests
              </Link>
            </>
          ) : (
            <Notice tone="warning">
              Your payment is still being confirmed. This usually takes a few seconds. Refresh this
              page, or check Settings shortly.
            </Notice>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
