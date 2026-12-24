import { memo, useContext } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { Daylit } from "./daylit";
import { LightContext } from "./light";
import { frames, useCycle, useSwing } from "./motion";
import {
  Backdrop,
  Embers,
  place,
  sceneParts,
  Scrim,
  type Person,
} from "./scene";

/**
 * The site's Northern Christmas backdrop (components/themes/northern-christmas):
 * a village in deep snow, with the family round a fire by the tree.
 * The northern lights come out at night.
 */
const { Layer, People, Puffs, Strip, Swaying, Glowing, Firelight } =
  sceneParts("northern-christmas");

/** Everyone around the fire, back row first. */
const BACK_ROW: Person[] = [
  { name: "person-1", box: [375, 777, 147, 131] },
  { name: "person-2", box: [776, 780, 127, 125] },
  { name: "person-3", box: [456, 754, 116, 114] },
  { name: "person-4", box: [711, 751, 120, 116] },
  { name: "person-5", box: [539, 766, 84, 86], child: true },
  { name: "person-6", box: [663, 768, 83, 84], child: true },
];
const FRONT_ROW: Person[] = [
  { name: "person-7", box: [445, 853, 116, 111] },
  { name: "person-8", box: [716, 868, 100, 97], child: true },
];

/** The top of each chimney, and how wide its smoke is. */
const CHIMNEYS = [
  [1229, 652, 70],
  [1610, 579, 120],
  [1852, 605, 95],
];

/** Snow at three distances, each with its own wind. */
const SNOW = [
  { name: "snow-far", seconds: 46, wind: 13 },
  { name: "snow-mid", seconds: 27, wind: 11 },
  { name: "snow-near", seconds: 15, wind: 9 },
] as const;

/** A curtain of light that brightens and drifts. */
function Aurora({
  name,
  x,
  y,
  seconds,
  side,
}: {
  name: "aurora-a" | "aurora-b";
  x: number;
  y: number;
  seconds: number;
  /** Which way it sets off: the two drift past each other. */
  side: 1 | -1;
}) {
  const swing = useSwing(seconds);
  const between = (from: number, to: number) =>
    frames(swing, [
      [0, side === 1 ? from : to],
      [1, side === 1 ? to : from],
    ]);
  return (
    <Layer
      name={name}
      box={[x, y, 1920, 600]}
      motion={{
        opacity: between(0.6, 1),
        transformOrigin: "50% 100%",
        transform: [
          { translateX: between(-48, 48) },
          { scaleY: between(0.94, 1.04) },
        ],
      }}
    />
  );
}

/** Father Christmas goes over every 70 seconds. */
function Sleigh() {
  const cycle = useCycle(70, 6 / 70);
  const transform = [
    {
      translateX: frames(cycle, [
        [0, -384],
        [0.2, 806],
        [0.4, 1997],
        [1, 1997],
      ]),
    },
    {
      translateY: frames(cycle, [
        [0, 96],
        [0.2, -58],
        [0.4, 58],
        [1, 58],
      ]),
    },
    {
      rotate: frames(cycle, [
        [0, "-5deg"],
        [0.4, "5deg"],
        [1, "5deg"],
      ]),
    },
  ];
  return (
    <Animated.View style={[place([0, 230, 340, 85]), { transform }]}>
      <Strip
        name="sleigh"
        count={2}
        width={340}
        height={85}
        x={0}
        beat={0.9}
        offset={0}
      />
    </Animated.View>
  );
}

const TILE = 960;
const TILES = [-1, 0, 1].flatMap((row) =>
  [0, 1, 2].map((column) => ({ x: column * TILE - 96, y: row * TILE })),
);

/** Tiles of snow that fall by their own height, over and over. */
function Snowfall({ name, seconds, wind }: (typeof SNOW)[number]) {
  const translateX = frames(useSwing(wind), [
    [0, -35],
    [1, 35],
  ]);
  const translateY = frames(useCycle(seconds), [
    [0, 0],
    [1, TILE],
  ]);
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { transform: [{ translateX }, { translateY }] },
      ]}
    >
      {TILES.map(({ x, y }) => (
        <Layer key={`${x},${y}`} name={name} box={[x, y, TILE, TILE]} />
      ))}
    </Animated.View>
  );
}

export const SnowScene = memo(function SnowScene() {
  return (
    <Daylit>
      <Snow />
    </Daylit>
  );
});

function Snow() {
  const light = useContext(LightContext);
  return (
    <Backdrop>
      <Layer name="sky" />
      {(light === "dusk" || light === "night") && (
        <Glowing
          name="twinkle"
          box={[39, 0, 1871, 376]}
          seconds={7}
          from={0.15}
          to={1}
        />
      )}
      {light === "night" && (
        <>
          <Aurora name="aurora-b" x={60} y={-20} seconds={23} side={-1} />
          <Aurora name="aurora-a" x={0} y={-60} seconds={17} side={1} />
        </>
      )}
      <Sleigh />
      <Layer name="land" box={[0, 330, 1920, 530]} />
      <Layer name="village" box={[0, 410, 1920, 670]} />
      {light !== "day" && (
        <Firelight name="windows" box={[1131, 637, 789, 199]} seconds={7} />
      )}
      {CHIMNEYS.map(([x, y, width], i) => (
        <Puffs
          key={x}
          name="smoke"
          box={[x - width / 2, y + width * 0.4, width]}
          count={4}
          seconds={15 + i * 2}
          thick={0.8}
        />
      ))}
      <Layer name="tree" box={[803, 382, 414, 584]} />
      {/* The two sets of lights take turns, slowly: nothing here may flash. */}
      <Glowing
        name="lights-a"
        box={[858, 429, 287, 467]}
        seconds={2.4}
        from={0.35}
        to={1}
      />
      <Glowing
        name="lights-b"
        box={[867, 439, 285, 457]}
        seconds={2.4}
        from={1}
        to={0.35}
      />
      <Glowing
        name="star"
        box={[890, 250, 240, 240]}
        seconds={5}
        from={0.8}
        to={1}
      />
      <Swaying
        name="snowman"
        box={[1250, 700, 184, 240]}
        seconds={7}
        degrees={0.9}
      />
      {light !== "day" && <Firelight name="glow" box={[290, 679, 700, 420]} />}
      <People row={BACK_ROW} />
      <Layer name="hearth" box={[562, 885, 156, 48]} />
      <View style={place([582, 759, 116, 158])}>
        <Strip
          name="flame"
          count={12}
          width={116}
          height={158}
          x={0}
          beat={1.1}
          offset={0}
        />
      </View>
      <Embers x={609} y={832} />
      <People row={FRONT_ROW} />
      <Layer name="front" box={[0, 527, 1920, 553]} />
      {SNOW.map((snow) => (
        <Snowfall key={snow.name} {...snow} />
      ))}
      <Scrim />
    </Backdrop>
  );
}
