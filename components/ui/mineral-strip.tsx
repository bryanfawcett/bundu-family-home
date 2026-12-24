/**
 * The seven African minerals down the left edge of every page, from
 * mzizi-registry at 425984a (n3-brand/site-mineral-strip.tsx).
 */
const MINERALS = [
  "bg-cobalt",
  "bg-tanzanite",
  "bg-malachite",
  "bg-gold",
  "bg-terracotta",
  "bg-sodalite",
  "bg-copper",
];

export function MineralStrip() {
  return (
    <div
      aria-hidden="true"
      data-slot="mineral-strip"
      className="pointer-events-none fixed left-0 top-0 z-[55] flex h-dvh w-1.5 flex-col"
    >
      {MINERALS.map((mineral) => (
        <span key={mineral} className={`flex-1 ${mineral}`} />
      ))}
    </div>
  );
}
