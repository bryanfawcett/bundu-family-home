/**
 * Navigation configuration using schema.org SiteNavigationElement vocabulary.
 * Single source of truth for all navigation across header and footer.
 */

export interface NavItem {
  "@type": "SiteNavigationElement";
  label: string;
  href: string;
  icon?: string;
  badge?: string;
  requiresAuth?: boolean;
  group: "main" | "footer" | "help";
}

export const navigation: NavItem[] = [
  // Main navigation (header)
  {
    "@type": "SiteNavigationElement",
    label: "Home",
    href: "/",
    group: "main",
  },
  {
    "@type": "SiteNavigationElement",
    label: "Portfolio",
    href: "/dashboard",
    group: "main",
    requiresAuth: true,
  },
  {
    "@type": "SiteNavigationElement",
    label: "Signage",
    href: "/signage",
    group: "main",
  },

  // Footer navigation
  {
    "@type": "SiteNavigationElement",
    label: "Help",
    href: "/help",
    group: "footer",
  },
  {
    "@type": "SiteNavigationElement",
    label: "Support",
    href: "/support",
    group: "footer",
  },
  {
    "@type": "SiteNavigationElement",
    label: "Privacy",
    href: "/privacy",
    group: "footer",
  },
];

export function getNavItems(group: NavItem["group"]): NavItem[] {
  return navigation.filter((n) => n.group === group);
}
