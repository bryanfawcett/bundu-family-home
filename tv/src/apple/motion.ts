import { createContext, useContext, useEffect, useMemo } from "react";
import { Animated, Easing } from "react-native";

/** False for people who turned on Reduce Motion: the scene stands still. */
export const MotionContext = createContext(true);

/**
 * Runs from 0 to 1 every `seconds`, over and over, starting at `offset`. It
 * stays there for 0 seconds.
 */
export function useCycle(seconds: number, offset = 0) {
  const moving = useContext(MotionContext);
  const value = useMemo(() => new Animated.Value(offset), [offset]);
  useEffect(() => {
    if (!moving || seconds === 0) return;
    const run = (from: number) =>
      Animated.timing(value, {
        toValue: 1,
        duration: seconds * 1000 * (1 - from),
        easing: Easing.linear,
        useNativeDriver: true,
      });
    run(offset).start(({ finished }) => {
      if (!finished) return;
      value.setValue(0);
      Animated.loop(run(0)).start();
    });
    return () => value.stopAnimation();
  }, [value, seconds, offset, moving]);
  return value;
}

/** Goes from 0 to 1 and back, `seconds` each way, slowing at both ends. */
export function useSwing(seconds: number) {
  const moving = useContext(MotionContext);
  const value = useMemo(() => new Animated.Value(0.5), []);
  useEffect(() => {
    if (!moving) return;
    const to = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration: seconds * 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const swing = Animated.loop(Animated.sequence([to(1), to(0)]));
    swing.start();
    return () => swing.stop();
  }, [value, seconds, moving]);
  return value;
}

/** Numbers, or angles such as "5deg". */
type Keyframes = [at: number, value: number | string][];

/** Reads a cycle or swing the way CSS reads its keyframes. */
export function frames(value: Animated.Value, keyframes: Keyframes) {
  return value.interpolate({
    inputRange: keyframes.map(([at]) => at),
    outputRange: keyframes.map(([, to]) => to) as string[],
  });
}

/** Shows a strip of `count` drawings one at a time, each `width` wide. */
export function strip(value: Animated.Value, count: number, width: number) {
  return frames(
    value,
    Array.from({ length: count }, (_, i): Keyframes => [
      [i / count, -i * width],
      [(i + 0.999) / count, -i * width],
    ]).flat(),
  );
}
