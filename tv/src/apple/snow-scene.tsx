import { memo } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { frames, useCycle, useSwing } from "./motion";
import { Backdrop, Embers, place, sceneParts, Scrim } from "./scene";

/**
 * The site's Northern Christmas backdrop (components/themes/northern-christmas):
 * a village in deep snow, with the family round a fire by the tree.
 */
const PICTURES = {
  auroraA: require("../../../public/themes/northern-christmas/aurora-a.webp"),
  auroraB: require("../../../public/themes/northern-christmas/aurora-b.webp"),
  flame: require("../../../public/themes/northern-christmas/flame.webp"),
  front: require("../../../public/themes/northern-christmas/front.webp"),
  glow: require("../../../public/themes/northern-christmas/glow.webp"),
  hearth: require("../../../public/themes/northern-christmas/hearth.webp"),
  land: require("../../../public/themes/northern-christmas/land.webp"),
  lightsA: require("../../../public/themes/northern-christmas/lights-a.webp"),
  lightsB: require("../../../public/themes/northern-christmas/lights-b.webp"),
  person1: require("../../../public/themes/northern-christmas/person-1.webp"),
  person2: require("../../../public/themes/northern-christmas/person-2.webp"),
  person3: require("../../../public/themes/northern-christmas/person-3.webp"),
  person4: require("../../../public/themes/northern-christmas/person-4.webp"),
  person5: require("../../../public/themes/northern-christmas/person-5.webp"),
  person6: require("../../../public/themes/northern-christmas/person-6.webp"),
  person7: require("../../../public/themes/northern-christmas/person-7.webp"),
  person8: require("../../../public/themes/northern-christmas/person-8.webp"),
  sky: require("../../../public/themes/northern-christmas/sky.webp"),
  sleigh: require("../../../public/themes/northern-christmas/sleigh.webp"),
  smoke: require("../../../public/themes/northern-christmas/smoke.webp"),
  snowFar: require("../../../public/themes/northern-christmas/snow-far.webp"),
  snowMid: require("../../../public/themes/northern-christmas/snow-mid.webp"),
  snowNear: require("../../../public/themes/northern-christmas/snow-near.webp"),
  snowman: require("../../../public/themes/northern-christmas/snowman.webp"),
  star: require("../../../public/themes/northern-christmas/star.webp"),
  tree: require("../../../public/themes/northern-christmas/tree.webp"),
  twinkle: require("../../../public/themes/northern-christmas/twinkle.webp"),
  village: require("../../../public/themes/northern-christmas/village.webp"),
  windows: require("../../../public/themes/northern-christmas/windows.webp"),
};

const { Layer, People, Puffs, Strip, Swaying, Glowing, Firelight } =
  sceneParts(PICTURES);

type People = Parameters<typeof People>[0]["row"];
/** Everyone around the fire, back row first. */
const BACK_ROW: People = [
  { name: "person1", box: [375, 777, 147, 131] },
  { name: "person2", box: [776, 780, 127, 125] },
  { name: "person3", box: [456, 754, 116, 114] },
  { name: "person4", box: [711, 751, 120, 116] },
  { name: "person5", box: [539, 766, 84, 86], child: true },
  { name: "person6", box: [663, 768, 83, 84], child: true },
];
const FRONT_ROW: People = [
  { name: "person7", box: [445, 853, 116, 111] },
  { name: "person8", box: [716, 868, 100, 97], child: true },
];

/** The top of each chimney, and how wide its smoke is. */
const CHIMNEYS = [
  [1229, 652, 70],
  [1610, 579, 120],
  [1852, 605, 95],
];

/** Snow at three distances, each with its own wind. */
const SNOW = [
  { name: "snowFar", seconds: 46, wind: 13 },
  { name: "snowMid", seconds: 27, wind: 11 },
  { name: "snowNear", seconds: 15, wind: 9 },
] as const;

/** A curtain of light that brightens and drifts. */
function Aurora({
  name,
  x,
  y,
  seconds,
  side,
}: {
  name: "auroraA" | "auroraB";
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
    <Backdrop>
      <Layer name="sky" />
      <Glowing
        name="twinkle"
        box={[39, 0, 1871, 376]}
        seconds={7}
        from={0.15}
        to={1}
      />
      <Aurora name="auroraB" x={60} y={-20} seconds={23} side={-1} />
      <Aurora name="auroraA" x={0} y={-60} seconds={17} side={1} />
      <Sleigh />
      <Layer name="land" box={[0, 330, 1920, 530]} />
      <Layer name="village" box={[0, 410, 1920, 670]} />
      <Firelight name="windows" box={[1131, 637, 789, 199]} seconds={7} />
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
        name="lightsA"
        box={[858, 429, 287, 467]}
        seconds={2.4}
        from={0.35}
        to={1}
      />
      <Glowing
        name="lightsB"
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
      <Firelight name="glow" box={[290, 679, 700, 420]} />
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
      <Scrim night="#1a0033" />
    </Backdrop>
  );
});
