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
  /** Shown on the support page, and where its form addresses the email. */
  supportEmail: "hello@bundu.family",
  location: "Zimbabwe",
  locationFlag: "\u{1F1FF}\u{1F1FC}",
  tagline: "Your smart home, powered by Shamwari",
  description:
    "A smart home interface and digital wall for everyone: clock, weather, news, exchange rates and a stock ticker on any TV. Being rebuilt, with accounts and the portfolio returning on your Mukoko account.",
  supportHours: "Monday - Friday, 9:00 AM - 5:00 PM CAT",
  responseTime: "Typically within 24 hours",
  companyDescription:
    "We're building the smart home platform for Africa and beyond — digital walls, agentic AI assistants, and tools to help families stay connected and informed.",
  /** Read when shown: a Worker has no clock while it starts, only 1970. */
  get copyright() {
    return `\u00A9 ${new Date().getFullYear()}`;
  },
  products: {
    home: {
      name: "Mukoko Home",
      url: "home.mukoko.com",
      description:
        "Transform any TV or display into a smart family hub with weather, news, exchange rates and a stock ticker.",
    },
    shamwari: {
      name: "Shamwari",
      url: "home.mukoko.com",
      description:
        "Your AI assistant. Returns to Mukoko Home with the rebuild.",
    },
    portfolio: {
      name: "Portfolio Manager",
      url: "home.mukoko.com/dashboard",
      description: "Being rebuilt. Returns with your Mukoko account.",
    },
  },
  links: {
    website: "https://www.nyuchi.com",
    home: "https://home.mukoko.com",
    weatherApi: "https://weather.mukoko.com/api/embed/current",
  },
} as const;
