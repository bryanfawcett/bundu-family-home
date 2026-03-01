import { cn } from "@/lib/utils";

interface HeroSectionProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  variant?: "brand" | "light";
  className?: string;
}

export function HeroSection({
  title,
  description,
  icon,
  actions,
  variant = "brand",
  className,
}: HeroSectionProps) {
  return (
    <section
      className={cn(
        "py-20",
        variant === "brand" &&
          "bg-[image:var(--gradient-brand)] text-white",
        variant === "light" && "bg-background text-foreground",
        className
      )}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          {icon && <div className="mb-6">{icon}</div>}
          <h1 className="text-4xl md:text-5xl font-bold mb-4">{title}</h1>
          {description && (
            <p
              className={cn(
                "text-xl",
                variant === "brand"
                  ? "text-purple-100"
                  : "text-muted-foreground"
              )}
            >
              {description}
            </p>
          )}
          {actions && <div className="mt-8">{actions}</div>}
        </div>
      </div>
    </section>
  );
}
