"use client";

import type { CSSProperties } from "react";
import { useClock } from "@/lib/hooks/use-clock";
import { isFireworksHour } from "@/lib/new-year";
import { place, sceneParts } from "../scene";

/**
 * The backdrop: a family around a campfire above Victoria Falls, under the
 * Southern Cross. The faint bow in the spray is real: a full moon makes one.
 * Decorative, so it is hidden from assistive tech.
 */

const { picture, Layer, Puffs, Strip } = sceneParts("new-year");

/** Everyone around the fire, back row first. The children bounce. */
const BACK_ROW = [
  { name: "person-1", box: [684, 709, 142, 121] },
  { name: "person-2", box: [1109, 706, 124, 122] },
  { name: "person-3", box: [766, 684, 112, 109] },
  { name: "person-4", box: [1043, 687, 116, 104] },
  { name: "person-5", box: [852, 697, 82, 80], child: true },
  { name: "person-6", box: [994, 701, 80, 76], child: true },
] satisfies Person[];
const FRONT_ROW = [
  { name: "person-7", box: [713, 757, 130, 117] },
  { name: "person-8", box: [810, 803, 88, 87], child: true },
  { name: "person-9", box: [1023, 802, 92, 88], child: true },
  { name: "person-10", box: [1087, 752, 124, 122] },
] satisfies Person[];

interface Person {
  name: string;
  box: [number, number, number, number];
  child?: boolean;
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
        animationDuration: child ? `${1.1 + (i % 3) * 0.12}s` : `${3 + i / 2}s`,
      }}
    />
  ));
}

const EMBERS = Array.from({ length: 9 }, (_, i) => ({
  left: `${48.4 + ((i * 7) % 32) / 10}%`,
  top: "71%",
  "--drift": `${((i * 5) % 9) - 4}`,
  animationDelay: `${-i * 0.61}s`,
  animationDuration: `${4 + ((i * 3) % 4)}s`,
})) as CSSProperties[];

const COLOURS = ["gold", "lilac", "flame", "green"];
/**
 * Where each one bursts: the middle of the burst, and how wide. Most go up in
 * front of the falls, because the clock and the greeting fill the sky.
 */
const ROCKETS = [
  [660, 500, 400],
  [1290, 490, 380],
  [960, 560, 340],
  [330, 540, 400],
  [1110, 150, 420],
  [1240, 560, 420],
  [800, 480, 430],
  [1660, 330, 420],
  [560, 230, 340],
  [1080, 500, 460],
  [200, 470, 360],
  [1350, 230, 360],
];

/**
 * A burst every 12 seconds, or about one a second in the year's first hour.
 * A turn is one launch and the wait after it; theme.css has its steps.
 */
function Fireworks() {
  const party = useClock(isFireworksHour);
  const count = party ? ROCKETS.length : 2;
  const turn = party ? 14 : 24;
  return ROCKETS.slice(0, count).map(([x, y, width], i) => {
    const timing = {
      animationDuration: `${turn}s`,
      animationDelay: `${(-i * turn) / count}s`,
    };
    return (
      <span
        key={i}
        style={place(x - width / 2, y - width / 2, width, width)}
        data-testid="firework"
      >
        <span
          className="rocket"
          style={{ ...timing, backgroundImage: picture("spark") }}
        />
        <span
          className="burst"
          style={{
            ...timing,
            backgroundImage: picture(`burst-${COLOURS[i % COLOURS.length]}`),
          }}
        />
      </span>
    );
  });
}

export function FallsScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-(image:--sky)"
    >
      <div className="scene">
        <Layer name="sky" />
        <Layer name="twinkle" box={[0, 0, 1896, 362]} motion="twinkle" />
        <span className="falling" style={place(0, 456, 1920, 290)}>
          <span style={{ backgroundImage: picture("falling") }} />
        </span>
        <Layer name="lip" box={[0, 424, 1920, 51]} />
        <Layer name="moonbow" box={[430, 300, 1100, 560]} motion="moonbow" />
        <Layer name="fog" box={[0, 548, 1920, 330]} />
        {[90, 560, 1130, 1600].map((x, i) => (
          <Puffs
            key={x}
            name="mist"
            box={[x, 800, 300]}
            count={3}
            seconds={17 + i * 3}
            thick={0.75}
          />
        ))}
        <Fireworks />
        <Layer name="ledge" box={[0, 656, 1920, 424]} />
        <Layer name="glow" box={[610, 600, 700, 420]} motion="firelight" />
        <People row={BACK_ROW} />
        <Layer name="hearth" box={[910, 807, 101, 42]} />
        <span style={place(905, 686, 110, 150)}>
          <Strip
            name="flame"
            count={12}
            width={110}
            height={150}
            x={0}
            beat={1.1}
            offset={0}
          />
        </span>
        {EMBERS.map((style, i) => (
          <span key={i} className="ember" style={style} />
        ))}
        <People row={FRONT_ROW} />
        <Layer name="grass" box={[0, 871, 1920, 125]} motion="grass" />
      </div>
      {/* Shade behind the clock and the countdown, so they read over fireworks */}
      <div className="scrim" />
      <div className="sky-scrim max-md:portrait:hidden" />
    </div>
  );
}
