import { cn } from "@/lib/utils";

interface PageShellProps {
  children: React.ReactNode;
  variant?: "light" | "dark" | "auth";
  className?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "full";
  padding?: boolean;
}

const maxWidthClasses = {
  sm: "max-w-screen-sm",
  md: "max-w-screen-md",
  lg: "max-w-screen-lg",
  xl: "max-w-7xl",
  full: "",
} as const;

export function PageShell({
  children,
  variant = "light",
  maxWidth = "xl",
  padding = true,
  className,
}: PageShellProps) {
  return (
    <div
      className={cn(
        "min-h-screen",
        variant === "light" && "bg-background",
        variant === "dark" && "bg-dusk-950 text-foreground",
        variant === "auth" && "bg-background text-foreground",
        className,
      )}
    >
      <div
        className={cn(
          padding && "px-4 sm:px-6 lg:px-8 py-6",
          maxWidthClasses[maxWidth],
          maxWidth !== "full" && "mx-auto",
        )}
      >
        {children}
      </div>
    </div>
  );
}
