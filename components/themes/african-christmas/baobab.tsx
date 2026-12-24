import { useId } from "react";
import { ORNAMENT_SLOTS } from "@/lib/christmas";
import { useLight } from "@/lib/hooks/use-light";
import { themePicture } from "@/lib/theme-light";
import { cn } from "@/lib/utils";

/**
 * Where each ornament hangs on the 1200x900 painting, in the order they are
 * earned. They spread over the whole crown from the start.
 */
const SLOTS: [number, number][] = [
  [105, 179],
  [1078, 247],
  [604, 140],
  [280, 460],
  [874, 479],
  [354, 158],
  [851, 198],
  [425, 328],
  [231, 301],
  [929, 332],
  [967, 125],
  [493, 223],
  [95, 324],
  [480, 104],
  [765, 119],
  [1006, 416],
  [183, 407],
  [242, 183],
  [696, 193],
  [955, 212],
  [1049, 328],
  [325, 313],
  [892, 265],
  [287, 244],
];

/** Bead colours: the ball, then its two bands. */
const BEADS = [
  ["--flame", "--mango", "--night"],
  ["--mango", "--protea", "--night"],
  ["--leaf-bright", "--mango", "--protea"],
  ["--lilac", "--night", "--mango"],
];

const LAYERS = [
  ["baobab", ""],
  ["leaves", "tree-leaves"],
  ["lights-a", "tree-lights"],
  ["lights-b", "tree-lights"],
];

/** A beaded ball on a wire loop: zigzag, dots, zigzag. */
function Ornament({
  x,
  y,
  beads: [ball, band, zigzag],
  shine,
}: {
  x: number;
  y: number;
  beads: string[];
  shine: string;
}) {
  const zigzagAt = (dy: number) =>
    `M-22 ${dy} l5.5 -7 l5.5 7 l5.5 -7 l5.5 7 l5.5 -7 l5.5 7 l5.5 -7 l5.5 7`;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="ornament">
        <path
          d="M0 -26 q-9 -13 0 -18 q9 5 0 18"
          className="fill-none stroke-(--mango)"
          strokeWidth="3"
        />
        <circle r="26" fill={`var(${ball})`} />
        <path
          d="M-25 -6 H25 V7 H-25z"
          fill={`var(${band})`}
          className="opacity-90"
        />
        {[-20, -10, 0, 10, 20].map((dx) => (
          <circle key={dx} cx={dx} cy="0.5" r="3.4" fill={`var(${zigzag})`} />
        ))}
        <path
          d={`${zigzagAt(-9)} ${zigzagAt(17)}`}
          className="fill-none"
          stroke={`var(${zigzag})`}
          strokeWidth="3"
        />
        <circle r="26" fill={`url(#${shine})`} />
      </g>
    </g>
  );
}

interface BaobabProps {
  /** Finished quests; each one hangs an ornament. */
  ornaments: number;
  className?: string;
}

/** The family tree: a baobab that fills with beaded ornaments. */
export function Baobab({ ornaments, className }: BaobabProps) {
  const hung = Math.min(ornaments, ORNAMENT_SLOTS);
  const complete = hung === ORNAMENT_SLOTS;
  const id = useId();
  const light = useLight() ?? "night";

  return (
    <div
      role="img"
      aria-label={`Family baobab with ${hung} of ${ORNAMENT_SLOTS} ornaments`}
      className={cn("relative h-full w-full", className)}
    >
      {LAYERS.map(([name, motion]) => (
        <span
          key={name}
          className={cn("tree-layer", motion)}
          style={{
            backgroundImage: `url(${themePicture("african-christmas", light, name)})`,
          }}
        />
      ))}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 900"
        preserveAspectRatio="xMidYMax meet"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <defs>
          {/* Light from the low sun, on the right */}
          <radialGradient id={`${id}shine`} cx="0.68" cy="0.3" r="0.8">
            <stop
              offset="0"
              stopColor="var(--color-stone-50)"
              stopOpacity="0.85"
            />
            <stop
              offset="0.25"
              stopColor="var(--color-stone-50)"
              stopOpacity="0"
            />
            <stop offset="0.6" stopColor="var(--night)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--night)" stopOpacity="0.75" />
          </radialGradient>
          <radialGradient id={`${id}glow`}>
            <stop offset="0" stopColor="var(--mango)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--mango)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {SLOTS.slice(0, hung).map(([x, y], i) => (
          <Ornament
            key={i}
            x={x}
            y={y}
            beads={BEADS[i % BEADS.length]}
            shine={`${id}shine`}
          />
        ))}
        {/* The star lights once the tree is full */}
        <g transform="translate(553 66)">
          {complete && <circle r="120" fill={`url(#${id}glow)`} />}
          <path
            d="M0 -46 L11 -14 L44 -14 L18 6 L28 38 L0 19 L-28 38 L-18 6 L-44 -14 L-11 -14Z"
            strokeWidth="4"
            className={
              complete
                ? "fill-(--mango) stroke-stone-50"
                : "fill-(--mango) stroke-(--mango) opacity-55"
            }
          />
        </g>
      </svg>
    </div>
  );
}
