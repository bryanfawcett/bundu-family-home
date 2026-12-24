"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { getNavItems } from "@/lib/data/navigation";
import { siteConfig } from "@/lib/data/site";
import { cn } from "@/lib/utils";

const navLinks = getNavItems("main");

export function Header() {
  const pathname = usePathname();

  return (
    <header className="relative z-10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt=""
            width={36}
            height={36}
            className="rounded-lg"
          />
          <span className="font-display text-xl text-foreground">
            {siteConfig.name}
          </span>
        </Link>
        <nav aria-label="Main" className="flex gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-xl px-3 font-bold transition-colors sm:px-4",
                pathname === link.href
                  ? "bg-panel text-mango"
                  : "text-foreground hover:bg-panel",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
