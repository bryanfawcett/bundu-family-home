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

// --- Landing page content ---

export const landingFeatures: Feature[] = [
  {
    "@type": "WebPageElement",
    icon: "Tv",
    name: "Digital Signage Dashboard",
    description:
      "Turn any TV into a family dashboard with the clock, the weather and news headlines.",
  },
  {
    "@type": "WebPageElement",
    icon: "Zap",
    name: "Always Up to Date",
    description:
      "The weather and news refresh on their own, so the display can run unattended.",
  },
  {
    "@type": "WebPageElement",
    icon: "Shield",
    name: "No Account Needed",
    description:
      "The display keeps its settings on the device. Accounts return with your Mukoko account in the rebuild.",
  },
  {
    "@type": "WebPageElement",
    icon: "TrendingUp",
    name: "Portfolio (Being Rebuilt)",
    description:
      "Portfolio tracking is being rebuilt and returns with your Mukoko account.",
  },
];

export const landingBenefits: string[] = [
  "Works on any TV or spare display with a browser",
  "Clock, weather and news, with stocks on a page of their own",
  "Choose which widgets to show",
  "Runs unattended and refreshes itself",
];

export const landingUseCases: Feature[] = [
  {
    "@type": "WebPageElement",
    icon: "Users",
    name: "For Families",
    description:
      "Put a calm dashboard on the living room TV: the time, the weather and the day's headlines.",
  },
  {
    "@type": "WebPageElement",
    icon: "BarChart3",
    name: "For Investors",
    description:
      "Open the stocks page from settings for share prices and exchange rates.",
  },
];

// --- Help page content ---

export const helpSections: HelpSection[] = [
  {
    "@type": "WebPageElement",
    name: "Getting Started",
    description: "Put Mukoko Home on your TV.",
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
    name: "Family Calls",
    description: "See your family on the TV while you talk.",
    links: [{ href: "/help/family-calls", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "On Your TV",
    description: "The screen saver, and what each kind of TV can show.",
    links: [{ href: "/help/tv", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "Make a Theme",
    description: "Turn your own pictures into a moving scene for the TV.",
    links: [{ href: "/help/themes", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "Accounts, Portfolio and Device Pairing",
    description: "Being rebuilt. These return with your Mukoko account.",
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
      "Open home.mukoko.com/signage in the TV or display browser",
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
      "Pick the clock format and temperature unit",
    ],
  },
  {
    "@type": "HowToStep",
    position: 3,
    name: "Your Mukoko Account",
    text: "Accounts, the portfolio and device pairing are being rebuilt.",
    details: [
      "They return with your Mukoko account in the rebuild",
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
      "Turn any TV into a family dashboard with the clock, the weather and news.",
  },
  {
    "@type": "WebPageElement",
    icon: "TrendingUp",
    name: "Portfolio (Being Rebuilt)",
    description: "Portfolio tracking returns with your Mukoko account.",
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
    description: "Get in touch with the team",
  },
];

// --- Support page content ---

export const supportQuickHelp: QuickHelpItem[] = [
  {
    "@type": "WebPageElement",
    icon: "Book",
    name: "Documentation",
    description: "Browse our comprehensive guides and tutorials",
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
    description: "New to Mukoko Home? Start here",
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
    detail: "We typically respond within 24 hours",
  },
  {
    "@type": "WebPageElement",
    icon: "MessageCircle",
    name: "Support Hours",
    description: "Monday - Friday, 9 AM - 5 PM CAT",
    detail: "Email us and we'll get back to you",
  },
];
