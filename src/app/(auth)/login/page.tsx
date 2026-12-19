import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, signupAllowed } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { Logo } from "@/components/logo";
import { LoginForm } from "./form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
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
        <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
          Pick up where you left off.
        </p>
      </div>

      <LoginForm next={next} />

      {open ? (
        <p className="mt-6 text-center text-xs text-text-muted">
          Need an account?{" "}
          <Link
            href={next === "/dashboard" ? "/signup" : `/signup?next=${encodeURIComponent(next)}`}
            className="font-medium text-accent hover:underline"
          >
            Create one free
          </Link>
        </p>
      ) : null}
    </div>
  );
}
