import { useContext, type ReactNode } from "react";
import {
  Animated,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";
import { frames, MotionContext, strip, useCycle, useSwing } from "./motion";

/**
 * What painted scenes are built from, for a TV without a web view. They follow
 * the site's (components/themes/scene.tsx and scene.css). An Apple TV screen
 * always measures 1920x1080 points, the size of the paintings, so every
 * position is the painting's own.
 */

export type Box = [x: number, y: number, width: number, height: number];

export interface Motion {
  opacity?: number | Animated.AnimatedInterpolation<string | number>;
  transform?: object[];
  transformOrigin?: string;
}

export interface StripPosition {
  /** From the left and bottom of whatever holds it. */
  x: number;
  y?: number;
  scale?: number;
  /** Seconds for one full pass through the drawings. */
  beat: number;
  /** Where in the beat this one starts, so that a group never marches. */
  offset: number;
}

/** Someone by the fire. The children bounce. */
export interface Person<Name> {
  name: Name;
  box: Box;
  child?: boolean;
}

const FULL: Box = [0, 0, 1920, 1080];

export const place = ([left, top, width, height]: Box) =>
  ({ position: "absolute", left, top, width, height }) as const;

/** Decorative, so VoiceOver and the remote both skip it. */
export function Backdrop({ children }: { children: ReactNode }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
      pointerEvents="none"
      accessibilityElementsHidden
    >
      {children}
    </View>
  );
}

const EMBERS = Array.from({ length: 9 }, (_, i) => {
  const seconds = 4 + ((i * 3) % 4);
  return {
    left: ((i * 7) % 32) * 1.92,
    drift: (((i * 5) % 9) - 4) * 19.2,
    seconds,
    offset: (i * 0.61) / seconds,
  };
});

function Ember({ left, drift, seconds, offset }: (typeof EMBERS)[number]) {
  const cycle = useCycle(seconds, offset);
  return (
    <Animated.View
      style={[
        styles.ember,
        {
          left,
          opacity: frames(cycle, [
            [0, 0],
            [0.12, 1],
            [1, 0],
          ]),
          transform: [
            {
              translateX: frames(cycle, [
                [0, 0],
                [1, drift],
              ]),
            },
            {
              translateY: frames(cycle, [
                [0, 0],
                [1, -269],
              ]),
            },
          ],
        },
      ]}
    />
  );
}

/** Sparks rising from a fire. */
export function Embers({ x, y }: { x: number; y: number }) {
  return (
    <View style={{ position: "absolute", left: x, top: y }}>
      {EMBERS.map((ember, i) => (
        <Ember key={i} {...ember} />
      ))}
    </View>
  );
}

/** The building blocks, drawing from one theme's pictures. */
export function sceneParts<Name extends string>(
  pictures: Record<Name, ImageSourcePropType>,
) {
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
        source={pictures[name]}
        resizeMode="stretch"
        fadeDuration={0}
        style={[place(box), motion as object]}
      />
    );
  }

  /** A strip of drawings, shown one at a time. */
  function Strip({
    name,
    count,
    x,
    y = 0,
    scale = 1,
    beat,
    offset,
    ...drawing
  }: StripPosition & {
    name: Name;
    count: number;
    width: number;
    height: number;
  }) {
    const width = drawing.width * scale;
    const height = drawing.height * scale;
    const translateX = strip(useCycle(beat, offset), count, width);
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
          source={pictures[name]}
          resizeMode="stretch"
          fadeDuration={0}
          style={{ width: width * count, height, transform: [{ translateX }] }}
        />
      </View>
    );
  }

  function Puff({
    name,
    box: [x, y, width],
    seconds,
    offset,
    thick,
  }: {
    name: Name;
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
      <Layer name={name} box={[x, y - width, width, width]} motion={motion} />
    );
  }

  /** Rising mist or smoke: a few puffs that follow each other. */
  const Puffs = ({
    name,
    box: [x, y, width],
    count,
    seconds,
    thick,
  }: {
    name: Name;
    box: [x: number, y: number, width: number];
    count: number;
    seconds: number;
    thick: number;
  }) =>
    Array.from({ length: count }, (_, i) => (
      <Puff
        key={i}
        name={name}
        box={[x + ((i * 37) % 23), y, width]}
        seconds={seconds}
        offset={i / count}
        thick={thick}
      />
    ));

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

  function Bouncing({
    name,
    box,
    seconds,
    offset,
  }: {
    name: Name;
    box: Box;
    seconds: number;
    offset: number;
  }) {
    const cycle = useCycle(seconds, offset);
    return (
      <Layer
        name={name}
        box={box}
        motion={{
          transformOrigin: "50% 100%",
          transform: [
            {
              translateY: frames(cycle, [
                [0, 0],
                [0.45, box[3] * -0.05],
                [1, 0],
              ]),
            },
            {
              rotate: frames(cycle, [
                [0, "0deg"],
                [0.45, "2deg"],
                [1, "0deg"],
              ]),
            },
          ],
        }}
      />
    );
  }

  const People = ({ row }: { row: Person<Name>[] }) =>
    row.map(({ name, box, child }, i) =>
      child ? (
        <Bouncing
          key={name}
          name={name}
          box={box}
          seconds={1.1 + (i % 3) * 0.12}
          offset={(i * 0.36) % 1}
        />
      ) : (
        <Swaying
          key={name}
          name={name}
          box={box}
          seconds={3 + i / 2}
          degrees={0.9}
        />
      ),
    );

  /** Fades between two strengths, `seconds` each way. */
  function Glowing({
    name,
    box,
    seconds,
    from,
    to,
  }: {
    name: Name;
    box: Box;
    seconds: number;
    from: number;
    to: number;
  }) {
    const opacity = frames(useSwing(seconds), [
      [0, from],
      [1, to],
    ]);
    return <Layer name={name} box={box} motion={{ opacity }} />;
  }

  /** Light from a fire, which never burns evenly. */
  function Firelight({
    name,
    box,
    seconds = 3.1,
  }: {
    name: Name;
    box: Box;
    seconds?: number;
  }) {
    const opacity = frames(useCycle(seconds), [
      [0, 0.8],
      [0.22, 1],
      [0.41, 0.72],
      [0.63, 0.95],
      [0.8, 0.7],
      [1, 0.8],
    ]);
    return <Layer name={name} box={box} motion={{ opacity }} />;
  }

  return { Layer, Strip, Puffs, People, Swaying, Glowing, Firelight };
}

/** False for people who turned on Reduce Motion. */
export const useMoving = () => useContext(MotionContext);

/** Keeps the clock readable over any picture. `night` is "#rrggbb". */
export function Scrim({ night }: { night: string }) {
  return (
    <View
      style={[
        styles.scrim,
        {
          backgroundImage: `radial-gradient(farthest-side at 0% 30%, ${night}e0 45%, ${night}00)`,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ember: {
    position: "absolute",
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#ffd740", // --mango in the themes
    shadowColor: "#ff7043", // --flame in the themes
    shadowOpacity: 1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 0 },
  },
  scrim: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 883,
    height: 670,
  },
});
