import { ORNAMENT_SLOTS } from "@/lib/christmas";
import { cn } from "@/lib/utils";

/** Where each ornament hangs, in the order they are earned. */
const SLOTS: [number, number][] = [
  [200, 92],
  [128, 118],
  [272, 116],
  [88, 86],
  [312, 84],
  [164, 66],
  [238, 64],
  [54, 126],
  [346, 122],
  [110, 52],
  [290, 50],
  [200, 40],
  [150, 146],
  [250, 144],
  [30, 92],
  [370, 90],
  [70, 58],
  [330, 56],
  [178, 122],
  [224, 118],
  [98, 146],
  [302, 144],
  [140, 88],
  [262, 88],
];

const COLOURS = [
  "fill-(--flame)",
  "fill-(--mango)",
  "fill-(--leaf-bright)",
  "fill-(--lilac)",
];

interface BaobabProps {
  /** Finished quests; each one hangs an ornament. */
  ornaments: number;
  className?: string;
}

/** The family tree: a baobab that fills with beaded ornaments. */
export function Baobab({ ornaments, className }: BaobabProps) {
  const hung = Math.min(ornaments, ORNAMENT_SLOTS);
  const complete = hung === ORNAMENT_SLOTS;

  return (
    <svg
      viewBox="0 -14 400 334"
      role="img"
      aria-label={`Family baobab with ${hung} of ${ORNAMENT_SLOTS} ornaments`}
      className={cn("h-full w-full", className)}
    >
      <ellipse
        cx="200"
        cy="304"
        rx="150"
        ry="12"
        className="fill-(--hill-near)"
      />
      {/* Trunk and branches */}
      <path
        className="fill-(--bark)"
        d="M132 306 q22-36 18-84 q-4-40-64-70 l10-14 q44 14 66 34 q-10-44-52-82 l14-9 q46 36 62 84 q2-44-4-84 h26 q-4 42 0 84 q14-50 60-86 l14 10 q-42 40-50 82 q24-22 64-34 l9 14 q-60 30-62 72 q-4 48 20 83 q-28-10-46-2 q-20-10-38 1 q-22-10-47 1z"
      />
      <path
        className="fill-none stroke-(--bark-dark)"
        strokeWidth="4"
        strokeLinecap="round"
        d="M176 288 q8-46 2-92 M202 290 q-2-54 2-104 M228 288 q-8-42-2-84"
      />
      {/* Leaf canopy, in clumps */}
      <g className="fill-(--leaf)">
        <ellipse cx="66" cy="98" rx="62" ry="40" />
        <ellipse cx="334" cy="96" rx="62" ry="40" />
        <ellipse cx="124" cy="62" rx="66" ry="42" />
        <ellipse cx="276" cy="60" rx="66" ry="42" />
        <ellipse cx="200" cy="50" rx="76" ry="44" />
        <ellipse cx="126" cy="124" rx="60" ry="30" />
        <ellipse cx="276" cy="122" rx="60" ry="30" />
        <ellipse cx="200" cy="100" rx="60" ry="32" />
      </g>
      <g className="fill-(--leaf-bright) opacity-40">
        <ellipse cx="112" cy="46" rx="42" ry="18" />
        <ellipse cx="204" cy="28" rx="48" ry="16" />
        <ellipse cx="294" cy="44" rx="40" ry="17" />
      </g>
      {SLOTS.map(([x, y], i) =>
        i < hung ? (
          <g key={i} className="ornament">
            <circle cx={x} cy={y} r="11" className={COLOURS[i % 4]} />
            <path
              d={`M${x - 9} ${y + 1} l4.5 -5 l4.5 5 l4.5 -5 l4.5 5`}
              className="fill-none stroke-(--night)"
              strokeWidth="2.4"
            />
          </g>
        ) : (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="5"
            className="fill-(--night) opacity-35"
          />
        ),
      )}
      {/* The star lights once the tree is full */}
      <path
        d="M200 -6 l7 15 l16 2 l-12 11 l3 16 l-14 -8 l-14 8 l3 -16 l-12 -11 l16 -2z"
        className={complete ? "ornament fill-(--mango)" : "fill-(--hill-near)"}
      />
    </svg>
  );
}
