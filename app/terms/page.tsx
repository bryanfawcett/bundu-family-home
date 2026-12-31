import type { Metadata } from "next";
import { ReadingPage, Section } from "@/components/layout/reading-page";
import { LINK } from "@/components/ui/styles";
import { siteConfig } from "@/lib/data/site";
import { terms } from "@/lib/data/terms";

export const metadata: Metadata = {
  title: "Terms of service | Bundu Family",
  description:
    "The rules for using Bundu Family on the web, phones, tablets and TVs.",
};

export default function TermsPage() {
  return (
    <ReadingPage
      title="Bundu Family terms of service"
      signedOut
      forTv
      intro={<p>Last updated: {terms.updated}</p>}
    >
      {terms.sections.map(({ title, paragraphs }) => (
        <Section key={title} title={title}>
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </Section>
      ))}
      <Section title="Your privacy and leaving">
        <p>
          Our{" "}
          <a href="/privacy" className={LINK}>
            privacy policy
          </a>{" "}
          explains what we keep, who receives it, and how long it stays. You can
          request account deletion in Settings, Privacy, Delete my account. If
          you cannot sign in, write to us. The policy explains what is deleted
          and what remains.
        </p>
        <p>
          Your account also opens other Mukoko apps. Deleting it removes that
          shared account too. You can stop using Bundu Family at any time.
        </p>
      </Section>
      <Section title="Contact us">
        <p>
          {siteConfig.legalName}, {siteConfig.location}. Write to{" "}
          <a href={`mailto:${siteConfig.supportEmail}`} className={LINK}>
            {siteConfig.supportEmail}
          </a>{" "}
          for questions, safety concerns or help with your account.
        </p>
      </Section>
    </ReadingPage>
  );
}
