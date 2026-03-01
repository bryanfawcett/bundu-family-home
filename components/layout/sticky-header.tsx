import { cn } from "@/lib/utils";

interface StickyHeaderProps {
  children: React.ReactNode;
  variant?: "light" | "dark";
  className?: string;
}

export function StickyHeader({
  children,
  variant = "light",
  className,
}: StickyHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-50 backdrop-blur-xl border-b",
        variant === "light" && "bg-card/80 border-border",
        variant === "dark" &&
          "bg-surface-dark/80 border-surface-dark-border",
        className
      )}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {children}
        </div>
      </div>
    </header>
  );
}
