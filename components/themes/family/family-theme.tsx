"use client";

import { useMemo, type CSSProperties } from "react";
import {
  pictureUrl,
  type Countdown,
  type Layer,
  type SavedTheme,
} from "@/lib/family-themes/theme";
import {
  movementCss,
  type MovementCss,
} from "@/lib/family-themes/movement-css";
import { countdownText } from "@/lib/family-themes/countdown";
import { useFamilyTheme } from "@/lib/hooks/use-family-themes";
import { useToday } from "@/lib/hooks/use-today";
import { useLight } from "@/lib/hooks/use-light";
import { Daylit } from "../daylit";
import { PlainBackdrop } from "../plain-backdrop";
import { place } from "../scene";

/** The display colours that an uploaded theme sets, for the widgets. */
export function useFamilyColours(): CSSProperties | undefined {
  const colours = useFamilyTheme()?.theme.colours;
  return (
    colours &&
    ({
      "--color-display-panel": `color-mix(in srgb, ${colours.night} 88%, transparent)`,
      "--color-display-muted": colours.text,
      "--color-display-accent": colours.highlight,
    } as CSSProperties)
  );
}

export function FamilyBackdrop() {
  const saved = useFamilyTheme();
  // Until it arrives, and after someone removes it.
  if (!saved) return <PlainBackdrop />;
  const scene = <FamilyScene saved={saved} />;
  return saved.theme.layers.some((layer) => layer.when) ? (
    <Daylit>{scene}</Daylit>
  ) : (
    scene
  );
}

/** An uploaded theme's painting. Decorative, so assistive tech skips it. */
export function FamilyScene({ saved }: { saved: SavedTheme }) {
  const { theme, version } = saved;
  const movement = useMemo(() => movementCss(theme), [theme]);
  const light = useLight();
  const { night, sky } = theme.colours;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={
        {
          "--night": night,
          background: `linear-gradient(to bottom, ${[...sky, sky[sky.length - 1]].join(", ")})`,
        } as CSSProperties
      }
    >
      <style>{movement.css}</style>
      <div className="scene">
        {theme.layers.flatMap((layer, i) =>
          layer.when && !(light && layer.when.includes(light))
            ? []
            : Array.from({ length: layer.copies ?? 1 }, (_, copy) => (
                <Piece
                  key={`${i}-${copy}`}
                  layer={layer}
                  copy={copy}
                  image={`url(${pictureUrl(version, layer.picture)})`}
                  movement={movement}
                />
              )),
        )}
      </div>
      {/* Shade behind the clock, so it reads over any picture */}
      <div className="scrim" />
    </div>
  );
}

/** Scatters copies evenly, and in the same places on every screen. */
const scatter = (copy: number, step: number) => ((copy + 0.5) * step) % 1;

function Piece({
  layer,
  copy,
  image,
  movement,
}: {
  layer: Layer;
  copy: number;
  image: string;
  movement: MovementCss;
}) {
  const { at, size, copies, spread = [0, 0], drawings, beat = 1 } = layer;
  const x = at[0] + (copies ? spread[0] * scatter(copy, 0.618) : 0);
  const y = at[1] + (copies ? spread[1] * scatter(copy, 0.755) : 0);
  const style: CSSProperties = place(x, y, ...size);

  const found = movement.animation(layer);
  if (found) {
    const { seconds, back, steady, pivot = "middle" } = found.movement;
    // Copies differ a little in speed, so that a group never marches.
    const pace = copies ? 0.8 + 0.4 * scatter(copy, 0.383) : 1;
    const time = (layer.seconds ?? seconds) * pace;
    const start = (layer.offset ?? 0) + (copies ? (time * copy) / copies : 0);
    Object.assign(style, {
      transformOrigin: `50% ${{ top: 0, middle: 50, bottom: 100 }[pivot]}%`,
      animationName: found.name,
      animationDuration: `${time}s`,
      animationDelay: `${-start}s`,
      animationIterationCount: "infinite",
      animationDirection: back ? "alternate" : "normal",
      animationTimingFunction: steady ? "linear" : "ease-in-out",
    });
  }

  if (!drawings) return <span style={{ ...style, backgroundImage: image }} />;
  return (
    <span className="sprite" style={style}>
      <span
        style={{
          width: `${drawings * 100}%`,
          backgroundImage: image,
          animationDuration: `${beat}s`,
          animationDelay: `${-beat * scatter(copy, 0.618)}s`,
          animationTimingFunction: `steps(${drawings})`,
        }}
      />
    </span>
  );
}

/** "3 sleeps to Tino's birthday", under the date. */
export function FamilyCountdown() {
  const countdown = useFamilyTheme()?.theme.countdown;
  return countdown ? <CountdownLine countdown={countdown} /> : null;
}

function CountdownLine({ countdown }: { countdown: Countdown }) {
  const today = useToday();
  return <>{today ? countdownText(countdown, today) : "\u00A0"}</>;
}
