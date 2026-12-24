import {
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import type { Light } from "../../../lib/signage/daylight";
import { LightContext } from "./light";

/** As on the site (daybreak in scene.css): time to load, then to fade. */
const LOAD_MS = 8000;
const FADE_MS = 8000;

/** Fades in over what is under it, unless it is there from the start. */
function Fade({
  fade,
  onShown,
  children,
}: {
  fade: boolean;
  onShown: () => void;
  children: ReactNode;
}) {
  // Only how it began matters: it stays when it becomes the only one.
  const [began] = useState({ fade, onShown });
  const opacity = useMemo(
    () => new Animated.Value(began.fade ? 0 : 1),
    [began],
  );
  useEffect(() => {
    if (!began.fade) return;
    const fading = Animated.timing(opacity, {
      toValue: 1,
      delay: LOAD_MS,
      duration: FADE_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    fading.start(({ finished }) => finished && began.onShown());
    return () => fading.stop();
  }, [began, opacity]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Draws a scene in the light outside. When that changes, the new scene loads
 * unseen and then fades in over the old one.
 */
export function Daylit({ children }: { children: ReactNode }) {
  const light = useContext(LightContext);
  const [shown, setShown] = useState<Light[]>([light]);
  if (shown[shown.length - 1] !== light) {
    setShown([shown[shown.length - 1], light]);
  }
  return shown.map((each, i) => (
    <Fade key={each} fade={i > 0} onShown={() => setShown([each])}>
      <LightContext value={each}>{children}</LightContext>
    </Fade>
  ));
}
