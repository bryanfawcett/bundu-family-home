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
          Last updated: March 1, 2026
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
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>Email address (for authentication via Stytch)</li>
              <li>Display name and profile information you provide</li>
              <li>Organization membership details</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mt-4 mb-2">
              Portfolio Data
            </h3>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>
                Stock transaction records (ticker, date, type, quantity, price)
              </li>
              <li>Portfolio preferences and settings</li>
              <li>Watchlist and alert configurations</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mt-4 mb-2">
              Signage Data
            </h3>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>Device pairing information</li>
              <li>Widget preferences and display settings</li>
              <li>Location data (for weather, if you grant permission)</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mt-4 mb-2">
              Third-Party Services
            </h3>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>Google OAuth tokens (for Photos, Calendar, Tasks access)</li>
              <li>
                We store encrypted access and refresh tokens in our database
              </li>
              <li>
                We only request the minimum scopes needed for functionality
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              3. How We Use Your Information
            </h2>
            <ul className="list-disc pl-6 space-y-1 text-foreground">
              <li>
                To provide and maintain the portfolio tracking and signage
                services
              </li>
              <li>To authenticate your identity and manage your account</li>
              <li>
                To generate AI-powered investment insights (anonymized portfolio
                data sent to Anthropic)
              </li>
              <li>To fetch real-time stock prices and market data</li>
              <li>
                To display your Google Photos, Calendar, and Tasks on signage
                devices
              </li>
              <li>To pair and manage your signage display devices</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              4. Data Storage and Security
            </h2>
            <p className="text-foreground leading-relaxed">
              Your data is stored in MongoDB with encryption at rest. We use
              HTTPS for all data transmission. Authentication is handled by
              Stytch B2B with secure, httpOnly session cookies. Google OAuth
              tokens are stored encrypted and automatically refreshed.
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
                <strong>Stytch</strong> - Authentication and session management
              </li>
              <li>
                <strong>Google APIs</strong> - Photos, Calendar, Tasks (with
                your explicit consent)
              </li>
              <li>
                <strong>Yahoo Finance</strong> - Stock price data (no personal
                data shared)
              </li>
              <li>
                <strong>OpenWeatherMap</strong> - Weather data (location-based,
                if permitted)
              </li>
              <li>
                <strong>Anthropic Claude</strong> - AI recommendations
                (anonymized portfolio summaries)
              </li>
              <li>
                <strong>Unsplash</strong> - Fallback photos for signage (no
                personal data shared)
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
                <strong>Access</strong> - You can view all your data through the
                application
              </li>
              <li>
                <strong>Correction</strong> - You can edit your transactions and
                profile at any time
              </li>
              <li>
                <strong>Deletion</strong> - Contact us to request account and
                data deletion
              </li>
              <li>
                <strong>Portability</strong> - You can export your transaction
                data
              </li>
              <li>
                <strong>Revocation</strong> - You can disconnect Google services
                at any time via Settings
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-foreground mb-3">
              8. Cookies
            </h2>
            <p className="text-foreground leading-relaxed">
              We use essential cookies only: a{" "}
              <code className="bg-muted px-1 rounded">stytch_session</code>{" "}
              cookie for authentication. We do not use tracking cookies,
              analytics cookies, or advertising cookies. Local storage is used
              for client-side state persistence (portfolio and signage
              preferences).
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
