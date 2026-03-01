"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { TrendingUp, Tv, Settings } from "lucide-react";
import { getNavItems } from "@/lib/data/navigation";
import { siteConfig } from "@/lib/data/site";

const navLinks = getNavItems("main");

export function Header() {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-white/70 backdrop-blur-xl border-b border-gray-200 shadow-sm"
          : ""
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        {/* Logo / Brand */}
        <Link href="/" className="flex items-center gap-3">
          {/* App Icon */}
          <div className="w-8 h-8 rounded-lg overflow-hidden">
            <Image
              src="/logo.png"
              alt={siteConfig.name}
              width={32}
              height={32}
            />
          </div>
          <span className="text-xl font-bold text-gray-900">
            {siteConfig.name}
          </span>
        </Link>

        {/* Nav Links */}
        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors ${
                pathname === link.href
                  ? "text-purple-600"
                  : "text-gray-600 hover:text-purple-600"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center bg-gradient-to-r from-purple-600 to-blue-600 rounded-full p-1 gap-1">
          <Link
            href="/dashboard"
            className="flex items-center justify-center w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Portfolio"
          >
            <TrendingUp className="w-5 h-5 text-white" />
          </Link>
          <Link
            href="/signage"
            className="flex items-center justify-center w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Signage"
          >
            <Tv className="w-5 h-5 text-white" />
          </Link>
          <Link
            href="/settings"
            className="flex items-center justify-center w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
            aria-label="Settings"
          >
            <Settings className="w-5 h-5 text-white" />
          </Link>
        </div>
      </div>
    </header>
  );
}
