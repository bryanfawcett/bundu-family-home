import { Header, Footer } from "@/components/layout";
import { siteConfig } from "@/lib/data/site";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="max-w-4xl mx-auto px-6 py-16">
        <h1 className="text-4xl font-bold text-foreground mb-4">
          Privacy Policy
        </h1>
        <p className="text-muted-foreground mb-8">
          Last updated: October 7, 2026
        </p>

        <div className="prose prose-gray max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              1. Introduction
            </h2>
            <p className="text-foreground leading-relaxed">
              {siteConfig.legalName} (&quot;we&quot;, &quot;us&quot;, or
              &quot;our&quot;) operates the {siteConfig.name} platform (
              {siteConfig.url}). This Privacy Policy explains how we collect,
              use, disclose, and safeguard your information when you use our
              service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              2. Information We Collect
            </h2>
            <h3 className="text-lg font-medium text-foreground mt-4 mb-2">
              Account Information
            </h3>
            <p className="text-foreground leading-relaxed">
              You sign in through WorkOS, which holds your name, email address
              and the family you belong to. The display keeps your sign-in in
              secure cookies so that it stays signed in.
            </p>

            <h3 className="text-lg font-medium text-foreground mt-4 mb-2">
              Portfolio Data
            </h3>
            <p className="text-foreground leading-relaxed">
              The portfolio is being rebuilt. Mukoko Home does not currently
              collect transaction or portfolio data.
            </p>

            <h3 className="text-lg font-medium text-foreground mt-4 mb-2">
              Signage Data
            </h3>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>
                Widget preferences and display settings, kept in your
                browser&apos;s local storage on the display
              </li>
              <li>
                Approximate location from your IP address (for weather), kept on
                the display
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              3. How We Use Your Information
            </h2>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>To provide and maintain the signage display</li>
              <li>To fetch real-time stock prices and market data</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              4. Data Storage and Security
            </h2>
            <p className="text-foreground leading-relaxed">
              Signage settings stay in the display&apos;s browser storage. We
              use HTTPS for all data transmission.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              5. Third-Party Services
            </h2>
            <p className="text-foreground leading-relaxed mb-3">
              We integrate with the following third-party services:
            </p>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>
                <strong>Yahoo Finance</strong> - Stock price data (no personal
                data shared)
              </li>
              <li>
                <strong>Mukoko Weather</strong> - Weather display
                (location-based, if permitted)
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              6. Data Sharing
            </h2>
            <p className="text-foreground leading-relaxed">
              We do not sell, trade, or rent your personal information to third
              parties. We only share data with the third-party services listed
              above as necessary to provide our services, and only the minimum
              data required.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              7. Your Rights
            </h2>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>
                <strong>Deletion</strong> - Clearing the display&apos;s browser
                storage removes its settings; contact us about any other data
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              8. Cookies
            </h2>
            <p className="text-foreground leading-relaxed">
              We do not set authentication cookies. We do not use tracking
              cookies, analytics cookies, or advertising cookies. Local storage
              is used for client-side state persistence (signage preferences).
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              9. Children&apos;s Privacy
            </h2>
            <p className="text-foreground leading-relaxed">
              Our service is not directed to individuals under the age of 13. We
              do not knowingly collect personal information from children under
              13.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              10. Changes to This Policy
            </h2>
            <p className="text-foreground leading-relaxed">
              We may update this Privacy Policy from time to time. We will
              notify you of any changes by updating the &quot;Last updated&quot;
              date at the top of this page.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              11. Contact Us
            </h2>
            <p className="text-foreground leading-relaxed">
              If you have questions about this Privacy Policy, please contact us
              at{" "}
              <a
                href={`mailto:${siteConfig.email}`}
                className="text-primary hover:underline"
              >
                {siteConfig.email}
              </a>
              .
            </p>
            <p className="text-foreground leading-relaxed mt-2">
              {siteConfig.legalName}
              <br />
              {siteConfig.location}
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
