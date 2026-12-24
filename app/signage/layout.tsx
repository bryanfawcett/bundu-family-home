import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bundu Family Signage",
  description: "Digital signage dashboard",
};

export default function SignageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-screen w-screen overflow-hidden bg-background text-foreground">
      {children}
    </div>
  );
}
