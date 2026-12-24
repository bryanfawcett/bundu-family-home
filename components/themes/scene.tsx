import type { CSSProperties } from "react";
import { useLight } from "@/lib/hooks/use-light";
import { themePicture, type PaintedTheme } from "@/lib/theme-light";

/**
 * What painted theme scenes are built from. Positions are pixels of a
 * 1920x1080 painting, and scene.css holds the movement.
 */

type Box = [x: number, y: number, width: number, height: number];

export const place = (x: number, y: number, width: number, height: number) => ({
  left: `${x / 19.2}%`,
  top: `${y / 10.8}%`,
  width: `${width / 19.2}%`,
  height: `${height / 10.8}%`,
});

const size = (width: number, height: number) => ({
  width: `calc(var(--w) * ${width / 19.2})`,
  height: `calc(var(--w) * ${height / 19.2})`,
});

export interface StripPosition {
  /** Position inside the parent, in painting pixels. */
  x: number;
  y?: number;
  scale?: number;
  /** Seconds for one full pass through the drawings. */
  beat: number;
  /** Where in the beat this one starts, so that a group never marches. */
  offset: number;
}

/** Someone by the fire. The children bounce. */
export interface Person {
  name: string;
  box: Box;
  child?: boolean;
}

const EMBERS = Array.from({ length: 9 }, (_, i) => ({
  left: ((i * 7) % 32) / 10,
  "--drift": `${((i * 5) % 9) - 4}`,
  animationDelay: `${-i * 0.61}s`,
  animationDuration: `${4 + ((i * 3) % 4)}s`,
}));

/** Sparks rising from a fire. Its left edge and top, in percent. */
export function Embers({ x, y }: { x: number; y: number }) {
  return EMBERS.map(({ left, ...style }, i) => (
    <span
      key={i}
      className="ember"
      style={{ left: `${x + left}%`, top: `${y}%`, ...style } as CSSProperties}
    />
  ));
}

/** The building blocks, drawing from one theme's folder of pictures. */
export function sceneParts(theme: PaintedTheme) {
  /** Finds a picture as it is painted in the light outside. */
  function usePicture() {
    const light = useLight() ?? "night";
    return (name: string) => `url(${themePicture(theme, light, name)})`;
  }

  function Layer({
    name,
    box = [0, 0, 1920, 1080],
    motion,
    style,
  }: {
    name: string;
    box?: Box;
    motion?: string;
    style?: CSSProperties;
  }) {
    const picture = usePicture();
    return (
      <span
        className={motion}
        style={{ ...place(...box), backgroundImage: picture(name), ...style }}
      />
    );
  }

  /** A strip of drawings, shown one at a time. */
  function Strip({
    name,
    count,
    width,
    height,
    x,
    y = 0,
    scale = 1,
    beat,
    offset,
  }: StripPosition & {
    name: string;
    count: number;
    width: number;
    height: number;
  }) {
    const picture = usePicture();
    return (
      <span
        className="sprite"
        style={{
          ...size(width * scale, height * scale),
          left: `calc(var(--w) * ${x / 19.2})`,
          bottom: `calc(var(--w) * ${y / 19.2})`,
        }}
      >
        <span
          style={{
            width: `${count * 100}%`,
            backgroundImage: picture(name),
            animationDuration: `${beat}s`,
            animationDelay: `${-offset * beat}s`,
            animationTimingFunction: `steps(${count})`,
          }}
        />
      </span>
    );
  }

  /** Rising mist or smoke: a few puffs that follow each other. */
  function Puffs({
    name,
    box: [x, y, width],
    count,
    seconds,
    thick,
  }: {
    name: string;
    box: [x: number, y: number, width: number];
    count: number;
    seconds: number;
    thick: number;
  }) {
    return Array.from({ length: count }, (_, i) => (
      <Layer
        key={i}
        name={name}
        box={[x + ((i * 37) % 23), y - width, width, width]}
        motion="puff"
        style={
          {
            "--thick": thick,
            animationDuration: `${seconds}s`,
            animationDelay: `${(-i * seconds) / count}s`,
          } as CSSProperties
        }
      />
    ));
  }

  function People({ row }: { row: Person[] }) {
    return row.map(({ name, box, child }, i) => (
      <Layer
        key={name}
        name={name}
        box={box}
        motion={child ? "bounce" : "sway"}
        style={{
          animationDelay: `${-i * 0.43}s`,
          animationDuration: child
            ? `${1.1 + (i % 3) * 0.12}s`
            : `${3 + i / 2}s`,
        }}
      />
    ));
  }

  return { usePicture, Layer, People, Strip, Puffs };
}
