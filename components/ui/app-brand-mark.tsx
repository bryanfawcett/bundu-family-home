/**
 * Bundu Family's part of Mzizi's app-brand-mark, pinned to registry commit
 * 2240a8843de1da0fe9b31595f9c61207dcd5fbd1 (source SHA-256
 * 7a02ea18284e814013eea65b86fe8c15e1a2e48cb8b56ce56d17f10f175cdb81).
 *
 * The shipped public/icons pair is byte-identical to that revision's official
 * bundu-family-icon-{light,dark}.png. Keep both images and let CSS choose the
 * surface's mark, using this app's explicit data-mode rather than system theme.
 * The header and sidebar already supply the wordmark, so no other brands or
 * unused wordmark variants are brought into this app.
 */
export type BrandName = "bundu-family";

interface BrandMarkProps {
  brand: BrandName;
  size?: number;
  decorative?: boolean;
  dark?: boolean;
}

const CSS = `
[data-slot="brand-mark"][data-mode="dark"] .brand-mark-light {
  display: none;
}
[data-slot="brand-mark"][data-mode="dark"] .brand-mark-dark {
  display: block;
}
`;

export function BrandMark({
  brand,
  size = 33,
  decorative = false,
  dark = false,
}: BrandMarkProps) {
  const alt = decorative ? "" : "Bundu Family";
  return (
    <span
      className="inline-flex min-w-0 shrink-0 items-center gap-2"
      data-slot="brand-mark"
      data-brand={brand}
      data-mode={dark ? "dark" : "light"}
    >
      <style href="mzizi-app-brand-mark" precedence="default">
        {CSS}
      </style>
      {/* eslint-disable-next-line @next/next/no-img-element -- canonical fixed-size static brand artwork */}
      <img
        src="/icons/bundu-family-light.png"
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className="brand-mark-light block shrink-0"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- canonical fixed-size static brand artwork */}
      <img
        src="/icons/bundu-family-dark.png"
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className="brand-mark-dark hidden shrink-0"
      />
    </span>
  );
}
