import {
  BrandMark as MziziBrandMark,
  type BrandName,
} from "@bundu/ui/react/app-brand-mark";

export type { BrandName };

/**
 * The package owns the mark and its light/dark artwork. This app chooses each
 * surface's mode explicitly, so it overrides the package's system-theme rules.
 */
export function BrandMark({
  brand,
  size = 33,
  decorative = false,
  dark = false,
}: {
  brand: BrandName;
  size?: number;
  decorative?: boolean;
  dark?: boolean;
}) {
  return (
    <span data-mode={dark ? "dark" : "light"} className="inline-flex shrink-0">
      <MziziBrandMark
        brand={brand}
        size={size}
        decorative={decorative}
        className={
          dark
            ? "[&>.brand-mark-light]:hidden! [&>.brand-mark-dark]:block!"
            : "[&>.brand-mark-light]:block! [&>.brand-mark-dark]:hidden!"
        }
      />
    </span>
  );
}
