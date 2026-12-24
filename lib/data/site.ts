/** Who runs the family home, in schema.org Organization vocabulary. */
export const siteConfig = {
  "@type": "Organization" as const,
  legalName: "Nyuchi Africa",
  location: "Zimbabwe",
  /** Shown on the support page, and where its form addresses the email. */
  supportEmail: "hello@bundu.family",
  links: {
    weatherApi: "https://weather.mukoko.com/api/embed/current",
  },
} as const;
