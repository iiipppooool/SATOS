import { BRAND, PLAN_NAME } from "@/lib/brand";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use">
      <p>
        These terms cover your use of {BRAND.name}. By creating an account you agree to them. If
        you are under 18, a parent or guardian should read them with you.
      </p>
      <h2>The service</h2>
      <p>
        {BRAND.name} provides Digital SAT practice material, written independently. It is not
        affiliated with or endorsed by the College Board. Practice scores are estimates and do not
        predict or guarantee any result on the real test.
      </p>
      <h2>Your account</h2>
      <p>
        Keep your password private. Choose a display name that is not offensive and does not
        impersonate anyone, because it appears on public leaderboards. We may remove names or
        accounts that break these rules.
      </p>
      <h2>{PLAN_NAME.paid} subscriptions</h2>
      <p>
        {PLAN_NAME.paid} renews automatically at the price shown at checkout until you cancel.
        You can cancel any time in Settings. You keep access until the end of the period you have
        paid for. Payments are processed by Stripe.
      </p>
      <h2>Acceptable use</h2>
      <p>
        Do not copy, scrape or redistribute the questions, use automated tools to play Blitz, or
        try to get around plan limits.
      </p>
      <h2>Contact</h2>
      <p>{BRAND.supportEmail}</p>
    </LegalPage>
  );
}
