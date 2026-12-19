import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { providerStatuses } from "@/lib/ai";
import Link from "next/link";
import { getEntitlements } from "@/lib/billing";
import { PLAN_NAME } from "@/lib/brand";
import { billingPortalAction } from "@/app/billing-actions";
import { SettingsForm } from "./form";
import {
  Badge,
  buttonClass,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  KeyValue,
  Notice,
  SectionHeading,
} from "@/components/ui";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const statuses = providerStatuses();

  const [attempts, entitlements, subscription] = await Promise.all([
    prisma.attempt.count({ where: { userId: user.id } }),
    getEntitlements(user.id),
    prisma.subscription.findUnique({ where: { userId: user.id }, select: { id: true } }),
  ]);
  const hasStripeCustomer = Boolean(subscription);

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Settings"
        description="Profile, study targets, appearance and your plan."
      />

      <SettingsForm
        name={user.name}
        email={user.email}
        settings={{
          theme: user.settings.theme,
          targetScore: user.settings.targetScore,
          testDate: user.settings.testDate ? user.settings.testDate.toISOString() : null,
          dailyMinutes: user.settings.dailyMinutes,
          studyDaysPerWeek: user.settings.studyDaysPerWeek,
          timezone: user.settings.timezone,
          aiProvider: user.settings.aiProvider,
          aiModel: user.settings.aiModel,
          aiEnabled: user.settings.aiEnabled,
          recognitionTimeoutSec: user.settings.recognitionTimeoutSec,
        }}
        providers={statuses}
      />

      <Card id="billing">
        <CardHeader>
          <div>
            <CardTitle>Plan and billing</CardTitle>
          </div>
          <Badge tone={entitlements.plus ? "correct" : "neutral"}>
            {entitlements.plus ? PLAN_NAME.paid : PLAN_NAME.free}
          </Badge>
        </CardHeader>
        <CardBody className="space-y-3 pt-3">
          {user.role === "admin" ? (
            <Notice>Admin account: every Plus feature is on, without a subscription.</Notice>
          ) : null}
          {hasStripeCustomer && entitlements.status !== "none" ? (
            <>
              <KeyValue label="Status">{entitlements.status.replace(/_/g, " ")}</KeyValue>
              {entitlements.currentPeriodEnd ? (
                <KeyValue label={entitlements.cancelAtPeriodEnd ? "Ends on" : "Renews on"}>
                  {entitlements.currentPeriodEnd.toLocaleDateString("en-US", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </KeyValue>
              ) : null}
              <form action={billingPortalAction}>
                <button type="submit" className={buttonClass("secondary", "sm")}>
                  Manage billing, change plan or cancel
                </button>
              </form>
            </>
          ) : entitlements.plus ? null : (
            <Link href="/pricing" className={buttonClass("primary", "sm")}>
              Upgrade to {PLAN_NAME.paid}
            </Link>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Account</CardTitle>
          </div>
        </CardHeader>
        <CardBody className="pt-3">
          <KeyValue label="Signed in as">{user.email}</KeyValue>
          <KeyValue label="Questions answered">{attempts}</KeyValue>
          {user.role === "admin" ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href="/admin/import" className={buttonClass("ghost", "sm")}>
                Import questions (admin)
              </Link>
              <Link href="/admin/reports" className={buttonClass("ghost", "sm")}>
                Reported questions (admin)
              </Link>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}
