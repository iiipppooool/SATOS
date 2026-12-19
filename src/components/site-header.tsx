import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "./logo";
import { buttonClass } from "./ui";
import { SiteMobileMenu } from "./site-mobile-menu";

export const SITE_LINKS = [
  { href: "/practice-tests", label: "Practice tests" },
  { href: "/question-bank", label: "Question bank" },
  { href: "/score-calculator", label: "Score calculator" },
  { href: "/daily", label: "Daily question" },
  { href: "/leaderboard", label: "Blitz" },
  { href: "/pricing", label: "Pricing" },
];

export async function SiteHeader() {
  let signedIn = false;
  try {
    signedIn = Boolean(await getCurrentUser());
  } catch {
    // Database unreachable: render the signed-out header rather than failing.
  }

  return (
    <header className="sticky top-0 z-30 border-b bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {SITE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-[var(--radius-control)] px-3 py-1.5 text-xs text-text-muted transition-colors hover:bg-surface-hover hover:text-text-base"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {signedIn ? (
            <Link href="/dashboard" className={buttonClass("primary", "sm")}>
              Open app
            </Link>
          ) : (
            <>
              <Link href="/login" className={`${buttonClass("ghost", "sm")} hidden sm:inline-flex`}>
                Sign in
              </Link>
              <Link href="/signup" className={buttonClass("primary", "sm")}>
                Start free
              </Link>
            </>
          )}
          <SiteMobileMenu links={SITE_LINKS} signedIn={signedIn} />
        </div>
      </div>
    </header>
  );
}
