import type { Metadata } from "next";
import "./globals.css";
import { MineralStrip } from "@/components/ui/mineral-strip";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Bundu Family",
  description:
    "A private home screen for one family's TVs, phones and tablets.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: { url: "/apple-icon.png", sizes: "180x180" },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className="bg-background text-foreground antialiased"
        suppressHydrationWarning
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg"
        >
          Skip to content
        </a>
        <MineralStrip />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
