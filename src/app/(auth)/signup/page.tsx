import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, signupAllowed } from "@/lib/auth";
import { SignupForm } from "./form";
import { safeNext } from "@/lib/safe-next";
import { Notice } from "@/components/ui";
import { Logo } from "@/components/logo";

export const metadata = { title: "Create account" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);

  const open = await signupAllowed();

  return (
    <div className="animate-in">
      <div className="mb-8">
        <Logo className="mb-5" />
        <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
          Free to start. No card needed.
        </p>
      </div>

      {open ? (
        <SignupForm next={next} />
      ) : (
        <Notice tone="warning">
          New signups are paused right now. If you already have an account, sign in.
        </Notice>
      )}

      <p className="mt-6 text-center text-xs text-text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
