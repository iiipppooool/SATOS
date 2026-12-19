import { BRAND } from "@/lib/brand";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <h2>What we collect</h2>
      <p>
        Your email address, your display name, a hashed password (we never see the password
        itself), and your practice activity: answers, times, scores, vocabulary reviews and Blitz
        results. If you subscribe, Stripe holds your payment details; we only store your Stripe
        customer reference and subscription status.
      </p>
      <h2>What we use it for</h2>
      <p>
        Running the service: scoring, choosing your next questions, your study plan, and
        leaderboards. Your display name and Blitz scores are visible to other users. Nothing else
        about you is public.
      </p>
      <h2>AI tutor</h2>
      <p>
        When you use the AI tutor, the question and your messages are sent to our AI provider to
        generate a reply.
      </p>
      <h2>Your data</h2>
      <p>
        You can download everything we hold about you from Settings. To delete your account,
        email {BRAND.supportEmail}.
      </p>
      <h2>Cookies</h2>
      <p>One cookie keeps you signed in. We do not use advertising cookies.</p>
    </LegalPage>
  );
}
