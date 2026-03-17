/**
 * Site configuration using schema.org Organization vocabulary.
 * Single source of truth for brand, company, and product information.
 */
export const siteConfig = {
  "@type": "Organization" as const,
  name: "Mukoko Home",
  legalName: "Nyuchi Africa",
  url: process.env.NEXT_PUBLIC_BASE_URL || "https://home.mukoko.com",
  email: "hello@mukoko.com",
  location: "Zimbabwe",
  locationFlag: "\u{1F1FF}\u{1F1FC}",
  tagline: "Your smart home, powered by Shamwari",
  description:
    "A smart home interface and digital wall for everyone. Photos, calendar, weather, news, portfolio tracking, and an AI assistant that reads your emails and manages your life.",
  supportHours: "Monday - Friday, 9:00 AM - 5:00 PM CAT",
  responseTime: "Typically within 24 hours",
  companyDescription:
    "We're building the smart home platform for Africa and beyond — digital walls, agentic AI assistants, and tools to help families stay connected and informed.",
  copyright: `\u00A9 ${new Date().getFullYear()}`,
  trial: {
    duration: "30-day",
    requiresCard: false,
    cancelAnytime: true,
  },
  products: {
    home: {
      name: "Mukoko Home",
      url: "home.mukoko.com",
      description:
        "Transform any TV or display into a smart family hub with photos, calendar, weather, news, and more.",
    },
    shamwari: {
      name: "Shamwari",
      url: "home.mukoko.com",
      description:
        "Your agentic AI assistant — reads emails, manages to-dos, provides portfolio advice, and takes actions on your behalf.",
    },
    portfolio: {
      name: "Portfolio Manager",
      url: "home.mukoko.com/dashboard",
      description:
        "Monitor your investments with real-time prices, performance charts, and AI-powered insights.",
    },
  },
  links: {
    website: "https://nyuchi.africa",
    home: "https://home.mukoko.com",
    weatherEmbed: "https://weather.mukoko.com/embed/iframe",
  },
} as const;
