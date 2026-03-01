/**
 * Site configuration using schema.org Organization vocabulary.
 * Single source of truth for brand, company, and product information.
 */
export const siteConfig = {
  "@type": "Organization" as const,
  name: "Bundu Family",
  legalName: "Nyuchi Africa",
  url: process.env.NEXT_PUBLIC_BASE_URL || "https://bundu.family",
  email: "hello@bundu.family",
  location: "Zimbabwe",
  locationFlag: "\u{1F1FF}\u{1F1FC}",
  tagline: "Portfolio & Signage Platform",
  description:
    "A beautiful platform for tracking investments and sharing what matters most. Portfolio analytics for the smart investor, digital signage for the modern family.",
  supportHours: "Monday - Friday, 9:00 AM - 5:00 PM CAT",
  responseTime: "Typically within 24 hours",
  companyDescription:
    "We're a family-run technology company building tools to help families and investors manage their wealth and stay connected.",
  copyright: `\u00A9 ${new Date().getFullYear()}`,
  trial: {
    duration: "30-day",
    requiresCard: false,
    cancelAnytime: true,
  },
  products: {
    portfolio: {
      name: "Portfolio Manager",
      url: "app.bundu.family",
      description:
        "Monitor your investments with real-time prices, performance charts, and AI-powered insights.",
    },
    signage: {
      name: "Digital Signage",
      url: "home.bundu.family",
      description:
        "Transform any TV into a beautiful family dashboard with photos, calendar, weather, and news.",
    },
  },
  links: {
    website: "https://nyuchi.africa",
    portfolio: "https://portfolio.bundu.family",
    jenkins: "http://192.168.3.206:8080",
    weatherEmbed: "https://weather.mukoko.com/embed/iframe",
  },
} as const;
