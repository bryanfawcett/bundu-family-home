import Link from "next/link";
import { getNavItems } from "@/lib/data/navigation";
import { siteConfig } from "@/lib/data/site";

const footerLinks = getNavItems("footer");

export function Footer() {
  return (
    <footer className="bg-dusk-950">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-6 sm:flex-row">
        <p className="text-sm text-muted-foreground">{siteConfig.tagline}</p>
        <nav aria-label="Footer" className="flex">
          {footerLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex min-h-11 items-center px-3 text-sm font-bold text-foreground hover:text-mango"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
