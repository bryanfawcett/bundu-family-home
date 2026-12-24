/**
 * Page content data using schema.org WebPageElement and HowToStep vocabulary.
 * Single source of truth for all content arrays across pages.
 */

import { siteConfig } from "@/lib/data/site";

// --- Schema.org interfaces ---

export interface Feature {
  "@type": "WebPageElement";
  name: string;
  description: string;
  icon: string;
}

export interface HowToStep {
  "@type": "HowToStep";
  position: number;
  name: string;
  text: string;
  details?: string[];
}

export interface QuickHelpItem {
  "@type": "WebPageElement";
  name: string;
  description: string;
  href: string;
  icon: string;
  gradientKey: "blue" | "purple" | "green";
}

export interface ContactMethod {
  "@type": "WebPageElement";
  name: string;
  description: string;
  detail: string;
  icon: string;
}

export interface HelpSection {
  "@type": "WebPageElement";
  name: string;
  description: string;
  links: { href: string; label: string }[];
}

// --- Help page content ---

export const helpSections: HelpSection[] = [
  {
    "@type": "WebPageElement",
    name: "Getting Started",
    description: "Put the family display on your TV.",
    links: [{ href: "/help/getting-started", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "Signage Display",
    description: "Open the digital wall on any TV or display.",
    links: [{ href: "/signage", label: "Open Signage" }],
  },
  {
    "@type": "WebPageElement",
    name: "Accounts, Portfolio and Device Pairing",
    description: "Not ready yet. These arrive with family sign-in.",
    links: [{ href: "/setup", label: "Learn More" }],
  },
];

// --- Getting Started page content ---

export const gettingStartedSteps: HowToStep[] = [
  {
    "@type": "HowToStep",
    position: 1,
    name: "Open Signage on Your TV",
    text: "Open the signage display in your TV's browser.",
    details: [
      "Open this site in the TV's browser and choose the TV display",
      "Press F for fullscreen",
    ],
  },
  {
    "@type": "HowToStep",
    position: 2,
    name: "Customise the Display",
    text: "Settings are kept on the device.",
    details: [
      "Press S on the signage screen to open its settings",
      "Choose which widgets to display",
      "Set your location for the weather",
      "Pick the clock format",
    ],
  },
  {
    "@type": "HowToStep",
    position: 3,
    name: "Family Sign-In",
    text: "Accounts, the portfolio and device pairing are not ready yet.",
    details: [
      "They arrive once family sign-in is set up",
      "Until then, the signage display works without signing in",
    ],
  },
];

export const gettingStartedFeatures: Feature[] = [
  {
    "@type": "WebPageElement",
    icon: "Tv",
    name: "Digital Signage",
    description:
      "Turn any TV into a family dashboard with the clock, weather, news, exchange rates and a stock ticker.",
  },
  {
    "@type": "WebPageElement",
    icon: "TrendingUp",
    name: "Portfolio (Not Ready Yet)",
    description: "Portfolio tracking arrives with family sign-in.",
  },
];

export const nextStepLinks = [
  {
    href: "/signage",
    title: "Signage Display",
    description: "Open the digital wall",
  },
  {
    href: "/support",
    title: "Support",
    description: "Ask for help with the app",
  },
];

// --- Support page content ---

export const supportQuickHelp: QuickHelpItem[] = [
  {
    "@type": "WebPageElement",
    icon: "Book",
    name: "Documentation",
    description: "Read the guides",
    href: "/help",
    gradientKey: "blue",
  },
  {
    "@type": "WebPageElement",
    icon: "HelpCircle",
    name: "FAQ",
    description: "Find answers to commonly asked questions",
    href: "/help",
    gradientKey: "purple",
  },
  {
    "@type": "WebPageElement",
    icon: "Zap",
    name: "Getting Started",
    description: "New here? Start with this",
    href: "/help/getting-started",
    gradientKey: "green",
  },
];

export const contactMethods: ContactMethod[] = [
  {
    "@type": "WebPageElement",
    icon: "Mail",
    name: "Email Support",
    description: siteConfig.supportEmail,
    detail: "For anything that is not working",
  },
];
