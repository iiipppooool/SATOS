"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

export function SiteMobileMenu({
  links,
  signedIn,
}: {
  links: Array<{ href: string; label: string }>;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="rounded p-1.5 text-text-muted hover:bg-surface-hover hover:text-text-base"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open ? (
        <nav
          aria-label="Mobile"
          className="absolute inset-x-0 top-14 border-b bg-bg-elevated px-4 py-3 shadow-[var(--shadow-popover)]"
        >
          <ul className="space-y-1">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded px-2 py-2 text-sm text-text-muted hover:bg-surface-hover hover:text-text-base"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {!signedIn ? (
              <li>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="block rounded px-2 py-2 text-sm text-text-muted hover:bg-surface-hover hover:text-text-base"
                >
                  Sign in
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
