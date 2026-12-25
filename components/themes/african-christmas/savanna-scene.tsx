"use client";

import type { CSSProperties } from "react";
import { useLight } from "@/lib/hooks/use-light";
import { Daylit } from "../daylit";
import { place, sceneParts, type StripPosition } from "../scene";

/**
 * The backdrop: December on the Zambezi, in the light outside. Elephants and giraffes
 * walk past a village, egrets fly home, and the spray of Victoria Falls rises
 * on the horizon. Decorative, so it is hidden from assistive tech.
 *
 * Positions are pixels of the 1920x1080 painting. public/themes/ORIGINS.md says
 * how the pictures were made, and theme.css holds the movement.
 */

const { usePicture, Layer, Puffs, Strip } = sceneParts("african-christmas");

const FRAMES = {
  elephant: { count: 16, width: 240, height: 156 },
  giraffe: { count: 16, width: 230, height: 246 },
  egret: { count: 10, width: 96, height: 80 },
};

function Sprite({
  name,
  ...position
}: StripPosition & { name: keyof typeof FRAMES }) {
  return <Strip name={name} {...FRAMES[name]} {...position} />;
}

/** A group that walks across, left to right, then leaves the scene a while. */
function Walkers({
  ground,
  seconds,
  start,
  rest,
  children,
}: {
  /** The painting's y where the feet touch. */
  ground: number;
  seconds: number;
  start: number;
  /** Where they stand when motion is reduced, in hundredths of the width. */
  rest: number;
  children: React.ReactNode;
}) {
  return (
    <span
      className="walker"
      style={
        {
          bottom: `${(1080 - ground) / 10.8}%`,
          "--rest": rest,
          animationDuration: `${seconds}s`,
          animationDelay: `${-start}s`,
        } as CSSProperties
      }
    >
      {children}
    </span>
  );
}

const EGRETS = [
  [150, 60, 0.62],
  [98, 84, 0.56],
  [92, 34, 0.55],
  [44, 104, 0.5],
  [36, 12, 0.48],
  [0, 58, 0.44],
];

const BAOBAB: [number, number, number, number] = [820, 390, 760, 570];

const FIREFLIES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${74 + ((i * 53) % 22)}%`,
  animationDelay: `${-((i * 1.7) % 9)}s`,
  animationDuration: `${6 + ((i * 7) % 6)}s`,
}));

export function SavannaScene({ baobab }: { baobab?: boolean }) {
  return (
    <Daylit>
      <Savanna baobab={baobab} />
    </Daylit>
  );
}

function Savanna({ baobab }: { baobab?: boolean }) {
  const picture = usePicture();
  const light = useLight();
  const dark = light === "night" || light === "dusk";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-(image:--sky)"
    >
      <div className="scene">
        <Layer name="sky" />
        {dark && (
          <Layer name="twinkle" box={[0, 0, 1896, 362]} motion="twinkle" />
        )}
        {(light === "dawn" || light === "dusk") && (
          <Layer name="rays" box={[650, -104, 1100, 720]} motion="rays" />
        )}
        <Layer name="cloud-left" box={[0, 339, 542, 285]} motion="cloud-left" />
        <Layer
          name="cloud-right"
          box={[1310, 147, 610, 462]}
          motion="cloud-right"
        />
        {dark && (
          <span className="flash" style={place(1383, 153, 494, 454)}>
            <span style={{ backgroundImage: picture("flash") }} />
          </span>
        )}
        <Puffs
          name="spray"
          box={[690, 668, 190]}
          count={5}
          seconds={24}
          thick={0.95}
        />
        {/* Birds sleep at night, and fireflies by day */}
        {light !== "night" && (
          <>
            <Layer name="eagle" box={[1130, 190, 84, 35]} motion="eagle" />
            <span className="flock" style={{ ...place(0, 150, 210, 160) }}>
              {EGRETS.map(([x, y, scale], i) => (
                <Sprite
                  key={i}
                  name="egret"
                  x={x}
                  y={y}
                  scale={scale}
                  beat={1.1 + (i % 3) * 0.08}
                  offset={i * 0.23}
                />
              ))}
            </span>
          </>
        )}
        <Layer name="glint-a" box={[0, 663, 1920, 124]} motion="glint-a" />
        <Layer name="glint-b" box={[0, 663, 1920, 125]} motion="glint-b" />
        <Layer name="hippo" box={[1000, 712, 92, 30]} motion="hippo" />
        <Layer name="land" box={[0, 542, 1920, 538]} />
        <Layer
          name="acacia-middle"
          box={[453, 590, 255, 190]}
          motion="sway"
          style={{ animationDelay: "-3s" }}
        />
        <Layer name="acacia-left" box={[0, 532, 239, 240]} motion="sway" />
        <Layer
          name="acacia-right"
          box={[1487, 502, 368, 271]}
          motion="sway"
          style={{ animationDelay: "-5s" }}
        />
        <Layer name="zebras" box={[1010, 716, 214, 84]} />
        <Walkers ground={826} seconds={96} start={34} rest={56}>
          <Sprite name="giraffe" x={170} scale={0.8} beat={2.5} offset={0.1} />
          <Sprite name="giraffe" x={0} scale={0.66} beat={2.3} offset={0.55} />
        </Walkers>
        <Layer name="village" box={[1390, 680, 441, 211]} />
        <Puffs
          name="spray"
          box={[1608, 712, 60]}
          count={3}
          seconds={11}
          thick={0.7}
        />
        <Walkers ground={872} seconds={128} start={44} rest={36}>
          <Sprite name="elephant" x={400} beat={2.5} offset={0} />
          <Sprite
            name="elephant"
            x={230}
            scale={0.5}
            beat={1.5}
            offset={0.35}
          />
          <Sprite name="elephant" x={0} scale={0.9} beat={2.4} offset={0.6} />
        </Walkers>
        {/* The tree as it stands all year, without the beads and lights */}
        {baobab && (
          <>
            <Layer name="baobab" box={BAOBAB} />
            <Layer name="leaves" box={BAOBAB} motion="tree-leaves" />
          </>
        )}
        <Layer name="guineafowl" box={[1236, 838, 52, 34]} motion="peck" />
        <Layer
          name="guineafowl"
          box={[1290, 850, 46, 30]}
          motion="peck"
          style={{ animationDelay: "-2.7s" }}
        />
        <Layer name="front" box={[0, 789, 1920, 236]} motion="grass" />
        {dark &&
          FIREFLIES.map((style) => (
            <span
              key={`${style.left}-${style.top}`}
              className="firefly"
              style={style}
            />
          ))}
      </div>
      {/* Shade behind the clock, so the date reads over a bright sky */}
      <div className="scrim" />
    </div>
  );
}
