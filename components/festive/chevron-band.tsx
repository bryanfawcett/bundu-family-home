import { cn } from "@/lib/utils";

/** A chevron course, after the one along the wall at Great Zimbabwe. */
export function ChevronBand({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("block h-4 w-full", className)}
      preserveAspectRatio="none"
    >
      <defs>
        <pattern
          id="chevron-course"
          width="24"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 13 L12 3 L24 13"
            className="fill-none stroke-current"
            strokeWidth="4"
          />
        </pattern>
      </defs>
      <rect width="100%" height="16" fill="url(#chevron-course)" />
    </svg>
  );
}
