import { Column, Spacer, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  height,
  openURL,
  paddingAll,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { CountdownFacts, FamilyFacts, WeatherFacts } from "./facts";

/**
 * How Android draws them. Each function runs by itself outside the app, so it
 * can use only its own names, the parts imported here, and its props. The names
 * of the widgets are in app.config.js.
 */

function FamilyWidget(props: FamilyFacts, environment: WidgetEnvironment) {
  "widget";
  const dark = environment.colorScheme === "dark";
  const strong = dark ? "#e5e5e3" : "#373635";
  const soft = dark ? "#ccccca" : "#504f4e";
  return (
    <Column
      modifiers={[
        openURL(
          `family.bundu.home://open/${props.calling ? "call" : "family"}`,
        ),
        fillMaxSize(),
        background(dark ? "#131211" : "#f3f3f1"),
        cornerRadius(24),
        paddingAll(16),
      ]}
    >
      <Text
        color={dark ? "#d9cfcc" : "#4e342e"}
        maxLines={2}
        style={{ fontSize: 14, fontWeight: "bold" }}
      >
        {props.calling || "Family board"}
      </Text>
      <Spacer modifiers={[height(6)]} />
      <Text color={strong} maxLines={4} style={{ fontSize: 16 }}>
        {props.notice || "Nothing on the board yet."}
      </Text>
      <Spacer modifiers={[height(6)]} />
      <Text color={soft} maxLines={1} style={{ fontSize: 14 }}>
        {props.from || " "}
      </Text>
    </Column>
  );
}

function WeatherWidget(props: WeatherFacts, environment: WidgetEnvironment) {
  "widget";
  const dark = environment.colorScheme === "dark";
  const strong = dark ? "#e5e5e3" : "#373635";
  return (
    <Column
      modifiers={[
        openURL("family.bundu.home://open/home"),
        fillMaxSize(),
        background(dark ? "#131211" : "#f3f3f1"),
        cornerRadius(24),
        paddingAll(16),
      ]}
    >
      <Text
        color={dark ? "#d9cfcc" : "#4e342e"}
        maxLines={1}
        style={{ fontSize: 14, fontWeight: "bold" }}
      >
        {props.place || "Weather"}
      </Text>
      <Text color={strong} maxLines={1} style={{ fontSize: 40 }}>
        {props.temp || "–"}
      </Text>
      <Text color={strong} maxLines={2} style={{ fontSize: 15 }}>
        {props.condition || "Open the app to see it."}
      </Text>
      <Text
        color={dark ? "#ccccca" : "#504f4e"}
        maxLines={1}
        style={{ fontSize: 14 }}
      >
        {props.range || " "}
      </Text>
    </Column>
  );
}

function CountdownWidget(props: CountdownFacts) {
  "widget";
  return (
    <Column
      horizontalAlignment="center"
      verticalArrangement="center"
      modifiers={[
        openURL("family.bundu.home://open/home"),
        fillMaxSize(),
        // The family's own brown, by day and by night.
        background("#4e342e"),
        cornerRadius(24),
        paddingAll(12),
      ]}
    >
      <Text
        color="#ffffff"
        maxLines={1}
        style={{
          fontSize: props.sleeps === "Today" ? 32 : 48,
          fontWeight: "bold",
          fontFamily: "serif",
        }}
      >
        {props.sleeps}
      </Text>
      <Text
        color="#d9cfcc"
        maxLines={2}
        style={{ fontSize: 15, textAlign: "center" }}
      >
        {props.label}
      </Text>
    </Column>
  );
}

export const widgets = {
  family: createWidget("FamilyWidget", FamilyWidget),
  weather: createWidget("WeatherWidget", WeatherWidget),
  countdown: createWidget("CountdownWidget", CountdownWidget),
};
