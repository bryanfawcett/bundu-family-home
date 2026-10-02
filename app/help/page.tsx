import Link from "next/link";
import { Header, Footer } from "@/components/layout";
import { helpSections } from "@/lib/data/content";
import { siteConfig } from "@/lib/data/site";

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main id="main-content" className="max-w-4xl mx-auto px-6 py-16">
        <h1 className="text-4xl font-bold text-foreground mb-4">Help Center</h1>
        <p className="text-lg text-muted-foreground mb-12">
          Find guides and resources to help you get the most out of{" "}
          {siteConfig.name}.
        </p>
        <div className="grid gap-8">
          {helpSections.map((section) => (
            <div
              key={section.name}
              className="rounded-xl border border-border bg-card p-6"
            >
              <h2 className="text-xl font-semibold text-card-foreground mb-2">
                {section.name}
              </h2>
              <p className="text-muted-foreground mb-4">
                {section.description}
              </p>
              <div className="flex flex-wrap gap-3">
                {section.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
