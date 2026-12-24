import { memo, type ReactNode } from "react";
import {
  Animated,
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";
import { frames, strip, useCycle, useSwing } from "./motion";

/**
 * The site's African Christmas backdrop (components/themes/african-christmas),
 * for a TV without a web view. An Apple TV screen always measures 1920x1080
 * points, the size of the painting, so every position is the painting's own.
 */
const PICTURES = {
  acaciaLeft: require("../../../public/themes/african-christmas/acacia-left.webp"),
  acaciaMiddle: require("../../../public/themes/african-christmas/acacia-middle.webp"),
  acaciaRight: require("../../../public/themes/african-christmas/acacia-right.webp"),
  baobab: require("../../../public/themes/african-christmas/baobab.webp"),
  cloudLeft: require("../../../public/themes/african-christmas/cloud-left.webp"),
  cloudRight: require("../../../public/themes/african-christmas/cloud-right.webp"),
  eagle: require("../../../public/themes/african-christmas/eagle.webp"),
  egret: require("../../../public/themes/african-christmas/egret.webp"),
  elephant: require("../../../public/themes/african-christmas/elephant.webp"),
  flash: require("../../../public/themes/african-christmas/flash.webp"),
  front: require("../../../public/themes/african-christmas/front.webp"),
  giraffe: require("../../../public/themes/african-christmas/giraffe.webp"),
  glintA: require("../../../public/themes/african-christmas/glint-a.webp"),
  glintB: require("../../../public/themes/african-christmas/glint-b.webp"),
  guineafowl: require("../../../public/themes/african-christmas/guineafowl.webp"),
  hippo: require("../../../public/themes/african-christmas/hippo.webp"),
  land: require("../../../public/themes/african-christmas/land.webp"),
  leaves: require("../../../public/themes/african-christmas/leaves.webp"),
  lightsA: require("../../../public/themes/african-christmas/lights-a.webp"),
  lightsB: require("../../../public/themes/african-christmas/lights-b.webp"),
  rays: require("../../../public/themes/african-christmas/rays.webp"),
  sky: require("../../../public/themes/african-christmas/sky.webp"),
  spray: require("../../../public/themes/african-christmas/spray.webp"),
  twinkle: require("../../../public/themes/african-christmas/twinkle.webp"),
  village: require("../../../public/themes/african-christmas/village.webp"),
  zebras: require("../../../public/themes/african-christmas/zebras.webp"),
} satisfies Record<string, ImageSourcePropType>;

type Name = keyof typeof PICTURES;
type Box = [x: number, y: number, width: number, height: number];
interface Motion {
  opacity?: Animated.AnimatedInterpolation<string | number>;
  transform?: object[];
  transformOrigin?: string;
}

const FULL: Box = [0, 0, 1920, 1080];
const place = ([left, top, width, height]: Box) =>
  ({ position: "absolute", left, top, width, height }) as const;

function Layer({
  name,
  box = FULL,
  motion,
}: {
  name: Name;
  box?: Box;
  motion?: Motion;
}) {
  return (
    <Animated.Image
      source={PICTURES[name]}
      resizeMode="stretch"
      fadeDuration={0}
      style={[place(box), motion as object]}
    />
  );
}

const SPRITES = {
  elephant: { count: 16, width: 240, height: 156 },
  giraffe: { count: 16, width: 230, height: 246 },
  egret: { count: 10, width: 96, height: 80 },
};

/** A strip of drawings, shown one at a time. */
function Sprite({
  name,
  x,
  y = 0,
  scale = 1,
  beat,
  offset,
}: {
  name: keyof typeof SPRITES;
  x: number;
  y?: number;
  scale?: number;
  /** Seconds for one full stride or wing beat. */
  beat: number;
  /** Where in the beat this one starts, so that a group never marches. */
  offset: number;
}) {
  const sprite = SPRITES[name];
  const width = sprite.width * scale;
  const height = sprite.height * scale;
  const translateX = strip(useCycle(beat, offset), sprite.count, width);
  return (
    <View
      style={{
        position: "absolute",
        left: x,
        bottom: y,
        width,
        height,
        overflow: "hidden",
      }}
    >
      <Animated.Image
        source={PICTURES[name]}
        resizeMode="stretch"
        style={{
          width: width * sprite.count,
          height,
          transform: [{ translateX }],
        }}
      />
    </View>
  );
}

/** A group that walks across, left to right, then leaves the scene a while. */
function Walkers({
  ground,
  seconds,
  offset,
  children,
}: {
  /** The painting's y where the feet touch. */
  ground: number;
  seconds: number;
  offset: number;
  children: ReactNode;
}) {
  const translateX = frames(useCycle(seconds, offset), [
    [0, -768],
    [0.72, 1958],
    [1, 1958],
  ]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: 0,
        bottom: 1080 - ground,
        transform: [{ translateX }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** One puff of rising mist or smoke. */
function Puff({
  box: [x, y, width],
  seconds,
  offset,
  thick,
}: {
  box: [x: number, y: number, width: number];
  seconds: number;
  offset: number;
  thick: number;
}) {
  const cycle = useCycle(seconds, offset);
  const motion = {
    opacity: frames(cycle, [
      [0, 0],
      [0.25, thick],
      [1, 0],
    ]),
    transform: [
      {
        translateX: frames(cycle, [
          [0, 0],
          [1, width * 0.35],
        ]),
      },
      {
        translateY: frames(cycle, [
          [0, 0],
          [1, width * -0.95],
        ]),
      },
      {
        scale: frames(cycle, [
          [0, 0.45],
          [1, 1.15],
        ]),
      },
    ],
  };
  return (
    <Layer name="spray" box={[x, y - width, width, width]} motion={motion} />
  );
}

const Puffs = ({
  box: [x, y, width],
  count,
  seconds,
  thick,
}: {
  box: [x: number, y: number, width: number];
  count: number;
  seconds: number;
  thick: number;
}) =>
  Array.from({ length: count }, (_, i) => (
    <Puff
      key={i}
      box={[x + ((i * 37) % 23), y, width]}
      seconds={seconds}
      offset={i / count}
      thick={thick}
    />
  ));

const EGRETS = [
  [150, 60, 0.62],
  [98, 84, 0.56],
  [92, 34, 0.55],
  [44, 104, 0.5],
  [36, 12, 0.48],
  [0, 58, 0.44],
];

function Flock() {
  const cycle = useCycle(78, 0.28);
  const transform = [
    {
      translateX: frames(cycle, [
        [0, -346],
        [0.7, 1997],
        [1, 1997],
      ]),
    },
    {
      translateY: frames(cycle, [
        [0, 115],
        [0.7, -58],
        [1, -58],
      ]),
    },
  ];
  return (
    <Animated.View style={[place([0, 150, 210, 160]), { transform }]}>
      {EGRETS.map(([x, y, scale], i) => (
        <Sprite
          key={i}
          name="egret"
          x={x}
          y={y}
          scale={scale}
          beat={1.1 + (i % 3) * 0.08}
          offset={(i * 0.23) % 1}
        />
      ))}
    </Animated.View>
  );
}

function Eagle() {
  const cycle = useCycle(52);
  const motion = {
    transform: [
      {
        translateX: frames(cycle, [
          [0, 0],
          [0.25, 115],
          [0.5, 250],
          [0.75, 115],
          [1, 0],
        ]),
      },
      {
        translateY: frames(cycle, [
          [0, 0],
          [0.25, 31],
          [0.5, 0],
          [0.75, -35],
          [1, 0],
        ]),
      },
      {
        rotate: frames(cycle, [
          [0, "-6deg"],
          [0.25, "5deg"],
          [0.5, "8deg"],
          [0.75, "-5deg"],
          [1, "-6deg"],
        ]),
      },
    ],
  };
  return <Layer name="eagle" box={[1130, 190, 84, 35]} motion={motion} />;
}

/** One soft glow inside the storm cloud now and then, never a strobe. */
function StormCloud() {
  const drift = useSwing(140);
  const cycle = useCycle(23, 0.6);
  return (
    <>
      <Layer
        name="cloudRight"
        box={[1310, 147, 610, 462]}
        motion={{
          transform: [
            {
              translateX: frames(drift, [
                [0, 0],
                [1, 43],
              ]),
            },
          ],
        }}
      />
      <Layer
        name="flash"
        box={[1383, 153, 494, 454]}
        motion={{
          opacity: frames(cycle, [
            [0, 0],
            [0.9, 0],
            [0.92, 0.75],
            [0.94, 0.35],
            [0.96, 0.6],
            [1, 0],
          ]),
          transform: [
            {
              translateX: frames(drift, [
                [0, 0],
                [1, 43],
              ]),
            },
          ],
        }}
      />
    </>
  );
}

function Hippo() {
  const cycle = useCycle(31);
  const motion = {
    opacity: frames(cycle, [
      [0, 0],
      [0.45, 0],
      [0.55, 1],
      [0.88, 1],
      [1, 0],
    ]),
    transform: [
      {
        translateY: frames(cycle, [
          [0, 14],
          [0.45, 14],
          [0.55, 0],
          [0.88, 0],
          [1, 14],
        ]),
      },
    ],
  };
  return <Layer name="hippo" box={[1000, 712, 92, 30]} motion={motion} />;
}

function Guineafowl({ box, offset }: { box: Box; offset: number }) {
  const cycle = useCycle(6, offset);
  const motion = {
    transformOrigin: "55% 90%",
    transform: [
      {
        rotate: frames(cycle, [
          [0, "0deg"],
          [0.55, "0deg"],
          [0.6, "16deg"],
          [0.63, "9deg"],
          [0.66, "16deg"],
          [0.69, "9deg"],
          [0.72, "16deg"],
          [0.75, "0deg"],
          [1, "0deg"],
        ]),
      },
    ],
  };
  return <Layer name="guineafowl" box={box} motion={motion} />;
}

/** Leans in the wind from its foot, `degrees` each way. */
function Swaying({
  name,
  box,
  seconds,
  degrees,
}: {
  name: Name;
  box: Box;
  seconds: number;
  degrees: number;
}) {
  const skewX = frames(useSwing(seconds), [
    [0, `${-degrees}deg`],
    [1, `${degrees}deg`],
  ]);
  return (
    <Layer
      name={name}
      box={box}
      motion={{ transformOrigin: "50% 100%", transform: [{ skewX }] }}
    />
  );
}

const FIREFLIES = Array.from({ length: 14 }, (_, i) => ({
  left: ((i * 37 + 11) % 100) * 19.2,
  top: (74 + ((i * 53) % 22)) * 10.8,
  seconds: 6 + ((i * 7) % 6),
  offset: ((i * 1.7) % 9) / 9,
}));

function Firefly({ left, top, seconds, offset }: (typeof FIREFLIES)[number]) {
  const cycle = useCycle(seconds, offset);
  return (
    <Animated.View
      style={[
        styles.firefly,
        {
          left,
          top,
          opacity: frames(cycle, [
            [0, 0],
            [0.35, 0.9],
            [0.6, 0.25],
            [0.8, 0.8],
            [1, 0],
          ]),
          transform: [
            {
              translateX: frames(cycle, [
                [0, 0],
                [0.6, 31],
                [1, 0],
              ]),
            },
            {
              translateY: frames(cycle, [
                [0, 0],
                [0.6, -42],
                [1, 0],
              ]),
            },
          ],
        },
      ]}
    />
  );
}

export const SavannaScene = memo(function SavannaScene() {
  const drift = useSwing(160);
  const twinkle = useSwing(7);
  const rays = useSwing(19);
  const glint = useSwing(2.3);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
    >
      <Layer name="sky" />
      <Layer
        name="twinkle"
        box={[0, 0, 1896, 362]}
        motion={{
          opacity: frames(twinkle, [
            [0, 0.15],
            [1, 1],
          ]),
        }}
      />
      <Layer
        name="rays"
        box={[650, -104, 1100, 720]}
        motion={{
          opacity: frames(rays, [
            [0, 0.45],
            [1, 1],
          ]),
          transformOrigin: "50% 100%",
          transform: [
            {
              rotate: frames(rays, [
                [0, "-3deg"],
                [1, "3deg"],
              ]),
            },
          ],
        }}
      />
      <Layer
        name="cloudLeft"
        box={[0, 339, 542, 285]}
        motion={{
          transform: [
            {
              translateX: frames(drift, [
                [0, 0],
                [1, -49],
              ]),
            },
          ],
        }}
      />
      <StormCloud />
      <Puffs box={[690, 668, 190]} count={5} seconds={24} thick={0.95} />
      <Eagle />
      <Flock />
      <Layer
        name="glintA"
        box={[0, 663, 1920, 124]}
        motion={{
          opacity: frames(glint, [
            [0, 0.15],
            [1, 1],
          ]),
        }}
      />
      <Layer
        name="glintB"
        box={[0, 663, 1920, 125]}
        motion={{
          opacity: frames(glint, [
            [0, 1],
            [1, 0.15],
          ]),
        }}
      />
      <Hippo />
      <Layer name="land" box={[0, 542, 1920, 538]} />
      <Swaying
        name="acaciaMiddle"
        box={[453, 590, 255, 190]}
        seconds={6}
        degrees={0.9}
      />
      <Swaying
        name="acaciaLeft"
        box={[0, 532, 239, 240]}
        seconds={7}
        degrees={0.9}
      />
      <Swaying
        name="acaciaRight"
        box={[1487, 502, 368, 271]}
        seconds={8}
        degrees={0.9}
      />
      <Layer name="zebras" box={[1010, 716, 214, 84]} />
      <Walkers ground={826} seconds={96} offset={0.35}>
        <Sprite name="giraffe" x={170} scale={0.8} beat={2.5} offset={0.1} />
        <Sprite name="giraffe" x={0} scale={0.66} beat={2.3} offset={0.55} />
      </Walkers>
      <Layer name="village" box={[1390, 680, 441, 211]} />
      <Puffs box={[1608, 712, 60]} count={3} seconds={11} thick={0.7} />
      <Walkers ground={872} seconds={128} offset={0.34}>
        <Sprite name="elephant" x={400} beat={2.5} offset={0} />
        <Sprite name="elephant" x={230} scale={0.5} beat={1.5} offset={0.35} />
        <Sprite name="elephant" x={0} scale={0.9} beat={2.4} offset={0.6} />
      </Walkers>
      <Guineafowl box={[1236, 838, 52, 34]} offset={0} />
      <Guineafowl box={[1290, 850, 46, 30]} offset={0.45} />
      <Swaying
        name="front"
        box={[0, 789, 1920, 236]}
        seconds={5}
        degrees={1.6}
      />
      {FIREFLIES.map((firefly) => (
        <Firefly key={`${firefly.left}-${firefly.top}`} {...firefly} />
      ))}
    </View>
  );
});

/** The family baobab with its lights on, standing in front of the scene. */
export function Baobab({ width }: { width: number }) {
  const rustle = useSwing(6);
  const lights = useSwing(2.6);
  const box: Box = [0, 0, width, (width * 3) / 4];
  return (
    <View
      style={{ width, height: box[3] }}
      accessible
      accessibilityLabel="Family baobab"
    >
      <Image source={PICTURES.baobab} resizeMode="stretch" style={place(box)} />
      <Layer
        name="leaves"
        box={box}
        motion={{
          transformOrigin: "50% 80%",
          transform: [
            {
              rotate: frames(rustle, [
                [0, "-0.35deg"],
                [1, "0.35deg"],
              ]),
            },
          ],
        }}
      />
      <Layer
        name="lightsA"
        box={box}
        motion={{
          opacity: frames(lights, [
            [0, 0.15],
            [1, 1],
          ]),
        }}
      />
      <Layer
        name="lightsB"
        box={box}
        motion={{
          opacity: frames(lights, [
            [0, 1],
            [1, 0.15],
          ]),
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  firefly: {
    position: "absolute",
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#ffd740", // --mango in the theme
    shadowColor: "#ffd740",
    shadowOpacity: 1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
});
