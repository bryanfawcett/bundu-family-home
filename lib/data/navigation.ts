/**
 * Navigation configuration using schema.org SiteNavigationElement vocabulary.
 * Single source of truth for all navigation across header, footer, and admin.
 */

export interface NavItem {
  "@type": "SiteNavigationElement";
  label: string;
  href: string;
  icon?: string;
  badge?: string;
  requiresAuth?: boolean;
  group: "main" | "footer" | "admin" | "help";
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
    label: "About",
    href: "/about",
    group: "footer",
  },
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
    label: "Admin",
    href: "/admin",
    group: "footer",
    requiresAuth: true,
  },
  {
    "@type": "SiteNavigationElement",
    label: "Privacy",
    href: "/privacy",
    group: "footer",
  },

  // Admin quick actions
  {
    "@type": "SiteNavigationElement",
    label: "User Management",
    href: "/admin/users",
    icon: "Users",
    badge: "Coming Soon",
    group: "admin",
    requiresAuth: true,
  },
  {
    "@type": "SiteNavigationElement",
    label: "System Settings",
    href: "/admin/settings",
    icon: "Settings",
    badge: "Coming Soon",
    group: "admin",
    requiresAuth: true,
  },
  {
    "@type": "SiteNavigationElement",
    label: "Analytics",
    href: "/admin/analytics",
    icon: "BarChart3",
    badge: "Coming Soon",
    group: "admin",
    requiresAuth: true,
  },
  {
    "@type": "SiteNavigationElement",
    label: "Security",
    href: "/admin/security",
    icon: "Shield",
    badge: "Coming Soon",
    group: "admin",
    requiresAuth: true,
  },
  {
    "@type": "SiteNavigationElement",
    label: "Portfolio Management",
    href: "/admin/portfolio",
    icon: "Package",
    badge: "Coming Soon",
    group: "admin",
    requiresAuth: true,
  },
  {
    "@type": "SiteNavigationElement",
    label: "Reports",
    href: "/admin/reports",
    icon: "FileText",
    badge: "Coming Soon",
    group: "admin",
    requiresAuth: true,
  },
];

export function getNavItems(group: NavItem["group"]): NavItem[] {
  return navigation.filter((n) => n.group === group);
}
