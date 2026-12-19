import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { Logo } from "./logo";
import { SITE_LINKS } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="border-t bg-bg-elevated">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-text-muted">{BRAND.tagline}</p>
        </div>
        <ul className="space-y-2 text-xs">
          {SITE_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="text-text-muted hover:text-text-base">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <ul className="space-y-2 text-xs">
          <li>
            <Link href="/terms" className="text-text-muted hover:text-text-base">
              Terms
            </Link>
          </li>
          <li>
            <Link href="/privacy" className="text-text-muted hover:text-text-base">
              Privacy
            </Link>
          </li>
          <li>
            <a href={`mailto:${BRAND.supportEmail}`} className="text-text-muted hover:text-text-base">
              Contact
            </a>
          </li>
          {BRAND.social.map((s) => (
            <li key={s.href}>
              <a href={s.href} className="text-text-muted hover:text-text-base" rel="noopener">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-5 text-[11px] leading-relaxed text-text-subtle sm:px-6">
          SAT® is a trademark registered by the College Board, which is not affiliated with, and
          does not endorse, this product. All practice questions on {BRAND.name} are original and
          written to the published Digital SAT specification. They are not official SAT questions.
        </p>
      </div>
    </footer>
  );
}
