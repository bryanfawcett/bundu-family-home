import type { CSSProperties } from "react";

/**
 * The backdrop: a stormy December dusk on the Zambezi. Elephants and giraffes
 * walk past a village, egrets fly home, and the spray of Victoria Falls rises
 * on the horizon. Decorative, so it is hidden from assistive tech.
 *
 * Positions are pixels of the 1920x1080 painting. public/themes/ORIGINS.md says
 * how the pictures were made, and theme.css holds the movement.
 */

const picture = (name: string) => `url(/themes/african-christmas/${name}.webp)`;

const place = (x: number, y: number, width: number, height: number) => ({
  left: `${x / 19.2}%`,
  top: `${y / 10.8}%`,
  width: `${width / 19.2}%`,
  height: `${height / 10.8}%`,
});

const size = (width: number, height: number) => ({
  width: `calc(var(--w) * ${width / 19.2})`,
  height: `calc(var(--w) * ${height / 19.2})`,
});

type Box = [x: number, y: number, width: number, height: number];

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
  return (
    <span
      className={motion}
      style={{ ...place(...box), backgroundImage: picture(name), ...style }}
    />
  );
}

interface SpriteProps {
  name: "elephant" | "giraffe" | "egret";
  /** Position inside the group, in painting pixels. */
  x: number;
  y?: number;
  scale?: number;
  /** Seconds for one full stride or wing beat. */
  beat: number;
  /** Where in the beat this one starts, so that a group never marches. */
  offset: number;
}

const FRAMES = {
  elephant: { count: 16, width: 240, height: 156 },
  giraffe: { count: 16, width: 230, height: 246 },
  egret: { count: 10, width: 96, height: 80 },
};

function Sprite({ name, x, y = 0, scale = 1, beat, offset }: SpriteProps) {
  const { count, width, height } = FRAMES[name];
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

/** Rising mist or smoke: a few puffs that follow each other. */
function Puffs({
  box: [x, y, width],
  count,
  seconds,
  thick,
}: {
  box: [x: number, y: number, width: number];
  count: number;
  seconds: number;
  thick: number;
}) {
  return Array.from({ length: count }, (_, i) => (
    <Layer
      key={i}
      name="spray"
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

const EGRETS = [
  [150, 60, 0.62],
  [98, 84, 0.56],
  [92, 34, 0.55],
  [44, 104, 0.5],
  [36, 12, 0.48],
  [0, 58, 0.44],
];

const FIREFLIES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${74 + ((i * 53) % 22)}%`,
  animationDelay: `${-((i * 1.7) % 9)}s`,
  animationDuration: `${6 + ((i * 7) % 6)}s`,
}));

export function SavannaScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-(image:--sky)"
    >
      <div className="scene">
        <Layer name="sky" />
        <Layer name="twinkle" box={[0, 0, 1896, 362]} motion="twinkle" />
        <Layer name="rays" box={[650, -104, 1100, 720]} motion="rays" />
        <Layer name="cloud-left" box={[0, 339, 542, 285]} motion="cloud-left" />
        <Layer
          name="cloud-right"
          box={[1310, 147, 610, 462]}
          motion="cloud-right"
        />
        <span className="flash" style={place(1383, 153, 494, 454)}>
          <span style={{ backgroundImage: picture("flash") }} />
        </span>
        <Puffs box={[690, 668, 190]} count={5} seconds={24} thick={0.95} />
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
        <Puffs box={[1608, 712, 60]} count={3} seconds={11} thick={0.7} />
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
        <Layer name="guineafowl" box={[1236, 838, 52, 34]} motion="peck" />
        <Layer
          name="guineafowl"
          box={[1290, 850, 46, 30]}
          motion="peck"
          style={{ animationDelay: "-2.7s" }}
        />
        <Layer name="front" box={[0, 789, 1920, 236]} motion="grass" />
        {FIREFLIES.map((style) => (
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
