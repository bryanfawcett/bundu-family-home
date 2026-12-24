import { Check } from "@/components/ui/icons";
import type { CSSProperties } from "react";
import { place } from "@/components/themes/scene";
import {
  familyThemeId,
  pictureUrl,
  type SavedTheme,
} from "@/lib/family-themes/theme";
import { THEMES, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";

const PER_ROW = 2;

/** Enough to know a theme by, and few enough for a TV with many of them. */
const PICTURES_SHOWN = 3;

/** An uploaded theme's sky and its biggest pictures, standing still. */
function UploadedPicture({ saved: { theme, version } }: { saved: SavedTheme }) {
  const { sky } = theme.colours;
  const area = ({ size }: { size: [number, number] }) => size[0] * size[1];
  const single = theme.layers.filter((one) => !one.copies && !one.drawings);
  const biggest = new Set(
    [...single].sort((a, b) => area(b) - area(a)).slice(0, PICTURES_SHOWN),
  );
  return (
    <span
      className="absolute inset-0 block"
      style={{
        background: `linear-gradient(to bottom, ${[...sky, sky[sky.length - 1]].join(", ")})`,
      }}
    >
      {single
        .filter((layer) => biggest.has(layer))
        .map(({ picture, at, size }, i) => (
          <span
            key={i}
            className="absolute block bg-[length:100%_100%] bg-no-repeat"
            style={
              {
                ...place(...at, ...size),
                backgroundImage: `url(${pictureUrl(version, picture)})`,
              } as CSSProperties
            }
          />
        ))}
    </span>
  );
}

/**
 * One card for each theme: a picture of it, its name, and a mark on the one in
 * use. The cards are Mzizi's card (n2-primitives/card) as a button. Rows are
 * marked for a TV remote, so there are two in each on every screen.
 */
export function ThemeCards({
  uploaded,
  value,
  onChange,
}: {
  uploaded: SavedTheme[];
  value: ThemeId;
  onChange: (id: ThemeId) => void;
}) {
  const themes: { id: ThemeId; name: string; saved?: SavedTheme }[] = [
    ...THEMES,
    ...uploaded.map((saved) => ({
      id: familyThemeId(saved.id),
      name: saved.theme.name,
      saved,
    })),
  ];
  const rows = Array.from(
    { length: Math.ceil(themes.length / PER_ROW) },
    (_, i) => themes.slice(i * PER_ROW, (i + 1) * PER_ROW),
  );
  return (
    <div data-remote-grid className="space-y-3.5">
      {rows.map((row) => (
        <div
          key={row[0].id}
          data-remote-row
          className="grid grid-cols-2 gap-3.5"
        >
          {row.map(({ id, name, saved }) => {
            const chosen = value === id;
            return (
              <button
                key={id}
                type="button"
                data-slot="card"
                aria-pressed={chosen}
                onClick={() => onChange(id)}
                className={cn(
                  "flex min-w-0 scroll-m-6 flex-col overflow-hidden rounded-[14px] border-2 bg-background text-left font-semibold outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                  chosen ? "border-primary" : "border-control-border",
                )}
              >
                <span
                  aria-hidden="true"
                  className="relative block aspect-video w-full overflow-hidden"
                >
                  {saved ? (
                    <UploadedPicture saved={saved} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- already small, and served as it is
                    <img
                      src={`/themes/${id}/card.webp`}
                      alt=""
                      width={768}
                      height={432}
                      className="h-full w-full object-cover"
                    />
                  )}
                  {chosen && (
                    <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-5 w-5" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="flex w-full flex-1 flex-col px-2 py-2.5 sm:px-3.5 [overflow-wrap:anywhere]">
                  {name}
                  {chosen && (
                    <span
                      aria-hidden="true"
                      className="font-normal text-muted-foreground"
                    >
                      In use
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
