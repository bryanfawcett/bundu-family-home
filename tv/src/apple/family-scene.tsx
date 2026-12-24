import { memo, useContext } from "react";
import { Animated, View } from "react-native";
import {
  findMovement,
  type Layer,
  type Movement,
  type SavedTheme,
} from "../../../lib/family-themes/theme";
import { familyPicture } from "./api";
import { Daylit } from "./daylit";
import { movementFrames } from "./family-movement";
import { LightContext } from "./light";
import { frames, MotionContext, strip, useCycle } from "./motion";
import { Backdrop, Scrim, type Motion } from "./scene";

/** Scatters copies evenly, and in the same places on every screen. */
const scatter = (copy: number, step: number) => ((copy + 0.5) * step) % 1;

const PIVOTS = { top: "50% 0%", middle: "50% 50%", bottom: "50% 100%" };

function useMovement(
  layer: Layer,
  movement: Movement | undefined,
  copy: number,
  size: number,
): Motion | undefined {
  const moving = useContext(MotionContext);
  // Copies differ a little in speed, so that a group never marches.
  const pace = layer.copies ? 0.8 + 0.4 * scatter(copy, 0.383) : 1;
  const time = (layer.seconds ?? movement?.seconds ?? 1) * pace;
  const start =
    (layer.offset ?? 0) + (layer.copies ? (time * copy) / layer.copies : 0);
  const turn = movement?.back ? time * 2 : time;
  const cycle = useCycle(movement ? turn : 0, (start / turn) % 1);
  if (!moving || !movement) return undefined;

  const { x, y, turn: rotate, lean, scale, show } = movementFrames(movement);
  const pixels = (keyframes: [number, number][]) =>
    frames(
      cycle,
      keyframes.map(([at, to]) => [at, to * size]),
    );
  const degrees = (keyframes: [number, number][]) =>
    frames(
      cycle,
      keyframes.map(([at, to]) => [at, `${to}deg`]),
    );
  return {
    opacity: show && frames(cycle, show),
    transformOrigin: PIVOTS[movement.pivot ?? "middle"],
    // In the order the site applies them.
    transform: [
      x && { translateX: pixels(x) },
      y && { translateY: pixels(y) },
      rotate && { rotate: degrees(rotate) },
      lean && { skewX: degrees(lean) },
      scale && { scale: frames(cycle, scale) },
    ].filter((part) => part !== undefined),
  };
}

function Piece({
  saved,
  layer,
  copy,
  size,
}: {
  saved: SavedTheme;
  layer: Layer;
  copy: number;
  /** How big to draw it. 1 fills the TV. */
  size: number;
}) {
  const { at, copies, spread = [0, 0], drawings = 1, beat = 1, move } = layer;
  const [left, top] = at.map(
    (start, i) =>
      (start +
        (copies ? spread[i] * scatter(copy, i === 0 ? 0.618 : 0.755) : 0)) *
      size,
  );
  const [width, height] = layer.size.map((side) => side * size);
  const motion = useMovement(
    layer,
    move ? findMovement(saved.theme.movements, move) : undefined,
    copy,
    size,
  );
  const translateX = strip(
    useCycle(drawings > 1 ? beat : 0, scatter(copy, 0.618)),
    drawings,
    width,
  );
  return (
    <Animated.View
      style={[
        { position: "absolute", left, top, width, height },
        drawings > 1 && { overflow: "hidden" },
        motion as object,
      ]}
    >
      <Animated.Image
        source={familyPicture(saved.version, layer.picture)}
        resizeMode="stretch"
        fadeDuration={0}
        style={{
          width: width * drawings,
          height,
          transform: drawings > 1 ? [{ translateX }] : [],
        }}
      />
    </Animated.View>
  );
}

/** A theme that the family uploaded, drawn as the site draws it. */
export const FamilyScene = memo(function FamilyScene({
  saved,
  size = 1,
}: {
  saved: SavedTheme;
  size?: number;
}) {
  const painting = <Painting saved={saved} size={size} />;
  return saved.theme.layers.some(({ when }) => when) ? (
    <Daylit>{painting}</Daylit>
  ) : (
    painting
  );
});

function Painting({ saved, size }: { saved: SavedTheme; size: number }) {
  const light = useContext(LightContext);
  const { colours, layers } = saved.theme;
  // A gradient needs two colours, and a theme may have one.
  const sky = [...colours.sky, colours.sky[colours.sky.length - 1]];
  return (
    <Backdrop>
      <View
        style={{
          position: "absolute",
          width: 1920 * size,
          height: 1080 * size,
          backgroundImage: `linear-gradient(to bottom, ${sky.join(", ")})`,
        }}
      />
      {layers.flatMap((layer, i) =>
        layer.when && !layer.when.includes(light)
          ? []
          : Array.from({ length: layer.copies ?? 1 }, (_, copy) => (
              <Piece
                key={`${i}-${copy}`}
                saved={saved}
                layer={layer}
                copy={copy}
                size={size}
              />
            )),
      )}
      {size === 1 && <Scrim night={colours.night} />}
    </Backdrop>
  );
}
