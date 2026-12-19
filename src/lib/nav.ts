export interface NavItem {
  href: string;
  label: string;
  /** Lucide icon name, resolved in the sidebar component. */
  icon: string;
  description: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/dashboard",
        label: "Home",
        icon: "gauge",
        description: "Where you stand, and what to do today",
      },
    ],
  },
  {
    label: "Practice",
    items: [
      {
        href: "/exam",
        label: "Practice tests",
        icon: "clock",
        description: "Full-length adaptive tests under timed conditions",
      },
      {
        href: "/practice",
        label: "Question bank",
        icon: "library",
        description: "Drill any skill at any difficulty",
      },
      {
        href: "/blitz",
        label: "Blitz",
        icon: "swords",
        description: "Fast rounds, solo or against friends",
      },
      {
        href: "/vocabulary",
        label: "Vocabulary",
        icon: "book",
        description: "Flashcards with spaced repetition",
      },
    ],
  },
  {
    label: "Support",
    items: [
      {
        href: "/tutor",
        label: "AI tutor",
        icon: "sparkles",
        description: "Explanations of your mistakes",
      },
      {
        href: "/plan",
        label: "Study plan",
        icon: "calendar",
        description: "Your schedule between now and the test",
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV.flatMap((group) => group.items);

export function navItemFor(pathname: string): NavItem | undefined {
  // Longest match wins so /practice/session resolves to /practice.
  return [...ALL_NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}
