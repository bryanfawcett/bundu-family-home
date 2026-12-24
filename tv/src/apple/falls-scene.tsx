import { memo, useContext } from "react";
import { Animated, View } from "react-native";
import { isFireworksHour } from "../../../lib/new-year";
import { Daylit } from "./daylit";
import { LightContext } from "./light";
import { frames, useCycle } from "./motion";
import {
  Backdrop,
  Embers,
  place,
  sceneParts,
  Scrim,
  useMoving,
  type Person,
} from "./scene";
import { useNow } from "./use-now";

/**
 * The site's New Year's backdrop (components/themes/new-year): a family around
 * a campfire above Victoria Falls. The bow in the spray is the sun's by day, and
 * a full moon's at night.
 */
const { Layer, People, Puffs, Strip, Swaying, Glowing, Firelight } =
  sceneParts("new-year");

/** Everyone around the fire, back row first. */
const BACK_ROW: Person[] = [
  { name: "person-1", box: [684, 709, 142, 121] },
  { name: "person-2", box: [1109, 706, 124, 122] },
  { name: "person-3", box: [766, 684, 112, 109] },
  { name: "person-4", box: [1043, 687, 116, 104] },
  { name: "person-5", box: [852, 697, 82, 80], child: true },
  { name: "person-6", box: [994, 701, 80, 76], child: true },
];
const FRONT_ROW: Person[] = [
  { name: "person-7", box: [713, 757, 130, 117] },
  { name: "person-8", box: [810, 803, 88, 87], child: true },
  { name: "person-9", box: [1023, 802, 92, 88], child: true },
  { name: "person-10", box: [1087, 752, 124, 122] },
];

const COLOURS = [
  "burst-gold",
  "burst-lilac",
  "burst-flame",
  "burst-green",
] as const;
/** The middle of each burst, and how wide it is. */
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
 * A rocket climbs, bursts, droops and fades in the first fifth of its turn,
 * then waits. Each burst grows brighter gradually: nothing here may flash.
 */
function Firework({
  x,
  y,
  width,
  colour,
  turn,
  offset,
}: {
  x: number;
  y: number;
  width: number;
  colour: (typeof COLOURS)[number];
  /** Seconds from one launch to the next. */
  turn: number;
  offset: number;
}) {
  const moving = useMoving();
  const cycle = useCycle(turn, offset);
  const rocket = {
    opacity: frames(cycle, [
      [0, 0],
      [0.01, 1],
      [0.05, 0.6],
      [0.056, 0],
      [1, 0],
    ]),
    transform: [
      {
        translateY: frames(cycle, [
          [0, 269],
          [0.02, 110],
          [0.035, 35],
          [0.05, 0],
          [1, 0],
        ]),
      },
    ],
  };
  const burst = {
    opacity: frames(cycle, [
      [0, 0],
      [0.05, 0],
      [0.072, 1],
      [0.11, 1],
      [0.15, 0.65],
      [0.19, 0],
      [1, 0],
    ]),
    transform: [
      {
        translateY: frames(cycle, [
          [0, 0],
          [0.11, 0],
          [0.15, width * 0.03],
          [0.19, width * 0.09],
          [1, width * 0.09],
        ]),
      },
      {
        scale: frames(cycle, [
          [0, 0.06],
          [0.05, 0.06],
          [0.06, 0.55],
          [0.072, 0.8],
          [0.09, 0.95],
          [0.11, 1],
          [0.19, 1.06],
          [1, 1.06],
        ]),
      },
    ],
  };
  return (
    <View style={place([x - width / 2, y - width / 2, width, width])}>
      {moving && (
        <Layer
          name="spark"
          box={[width * 0.485, width * 0.5, width * 0.03, width * 0.24]}
          motion={rocket}
        />
      )}
      <Layer
        name={colour}
        box={[0, 0, width, width]}
        motion={moving ? burst : { opacity: 0.8 }}
      />
    </View>
  );
}

/** After dark, a burst every 12 seconds, or about one a second in the year's first hour. */
function Fireworks() {
  const light = useContext(LightContext);
  const party = isFireworksHour(useNow());
  // Midnight can be light near the poles, and the party still goes on.
  if (!party && (light === "day" || light === "dawn")) return null;
  const count = party ? ROCKETS.length : 2;
  const turn = party ? 14 : 24;
  return ROCKETS.slice(0, count).map(([x, y, width], i) => (
    <Firework
      // A new turn needs new timing from the start.
      key={`${turn}-${i}`}
      x={x}
      y={y}
      width={width}
      colour={COLOURS[i % COLOURS.length]}
      turn={turn}
      offset={i / count}
    />
  ));
}

/** Two pictures of the water that slide down behind the lip by one. */
function FallingWater() {
  const translateY = frames(useCycle(2.6), [
    [0, -290],
    [1, 0],
  ]);
  return (
    <View style={[place([0, 456, 1920, 290]), { overflow: "hidden" }]}>
      <Animated.View style={{ transform: [{ translateY }] }}>
        <Layer name="falling" box={[0, 0, 1920, 290]} />
        <Layer name="falling" box={[0, 290, 1920, 290]} />
      </Animated.View>
    </View>
  );
}

export const FallsScene = memo(function FallsScene() {
  return (
    <Daylit>
      <Falls />
    </Daylit>
  );
});

function Falls() {
  const light = useContext(LightContext);
  return (
    <Backdrop>
      <Layer name="sky" />
      {(light === "dusk" || light === "night") && (
        <Glowing
          name="twinkle"
          box={[0, 0, 1896, 362]}
          seconds={7}
          from={0.15}
          to={1}
        />
      )}
      <FallingWater />
      <Layer name="lip" box={[0, 424, 1920, 51]} />
      {(light === "day" || light === "night") && (
        <Glowing
          name="moonbow"
          box={[430, 300, 1100, 560]}
          seconds={13}
          from={0.35}
          to={1}
        />
      )}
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
      {light !== "day" && <Firelight name="glow" box={[610, 600, 700, 420]} />}
      <People row={BACK_ROW} />
      <Layer name="hearth" box={[910, 807, 101, 42]} />
      <View style={place([905, 686, 110, 150])}>
        <Strip
          name="flame"
          count={12}
          width={110}
          height={150}
          x={0}
          beat={1.1}
          offset={0}
        />
      </View>
      <Embers x={929} y={767} />
      <People row={FRONT_ROW} />
      <Swaying
        name="grass"
        box={[0, 871, 1920, 125]}
        seconds={5}
        degrees={1.6}
      />
      <Scrim />
    </Backdrop>
  );
}
