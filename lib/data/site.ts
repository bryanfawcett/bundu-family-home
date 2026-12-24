/** Single source of truth for the app's name, links and contact address. */
export const siteConfig = {
  name: "Bundu Family Home",
  /** Shown on the support page, and where its form addresses the email. */
  supportEmail: "hello@bundu.family",
  tagline: "Our family's home screen, wherever we are.",
  links: {
    weatherApi: "https://weather.mukoko.com/api/embed/current",
  },
} as const;
