"use client";

import Link from "next/link";
import Image from "next/image";

const footerLinks = [
  { href: "/about", label: "About" },
  { href: "/help", label: "Help" },
  { href: "/support", label: "Support" },
  { href: "/admin", label: "Admin" },
];

export function Footer() {
  return (
    <footer className="border-t border-gray-200 py-12 mt-20 bg-white">
      <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg overflow-hidden">
            <Image
              src="/logo.png"
              alt="Bundu Family"
              width={32}
              height={32}
            />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold text-gray-900">Bundu Family</span>
            <span className="text-xs text-gray-900 italic hidden sm:inline">
              Portfolio & Signage Platform
            </span>
          </div>
        </div>

        {/* Links */}
        <nav className="flex flex-wrap justify-center gap-8">
          {footerLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-gray-600 hover:text-purple-600 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right */}
        <div className="flex items-center gap-6 text-sm text-gray-900">
          <span>
            By{" "}
            <Link href="https://nyuchi.africa" className="text-purple-600 font-semibold hover:underline">
              Nyuchi Africa
            </Link>
          </span>
          <span>© 2026 Zimbabwe 🇿🇼</span>
        </div>
      </div>
    </footer>
  );
}
