import {
  HStack,
  Image,
  Spacer,
  Text,
  VStack,
  ZStack,
  AccessoryWidgetBackground,
} from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  privacySensitive,
  renderingMode,
  resizable,
  widgetURL,
  activityBackgroundTint,
} from "@expo/ui/swift-ui/modifiers";
import {
  createLiveActivity,
  createWidget,
  type LiveActivityEnvironment,
  type WidgetEnvironment,
} from "expo-widgets";
import type { CountdownFacts, FamilyFacts, WeatherFacts } from "./facts";

/**
 * How an iPhone and iPad draw them. Each function runs by itself outside the
 * app, so it can use only its own names, the parts imported here, and its
 * props. The names of the widgets are in app.config.js.
 */

function FamilyWidget(props: FamilyFacts, environment: WidgetEnvironment) {
  "widget";
  const dark = environment.colorScheme === "dark";
  const strong = dark ? "#e5e5e3" : "#373635";
  const soft = dark ? "#ccccca" : "#504f4e";
  const main = dark ? "#d9cfcc" : "#4e342e";
  const link = `family.bundu.home://open/${props.calling ? "call" : "family"}`;

  // The lock screen is for anyone to see, so it says who and never what.
  if (environment.widgetFamily === "accessoryRectangular") {
    return (
      <VStack
        alignment="leading"
        modifiers={[containerBackground("clear", "widget"), widgetURL(link)]}
      >
        <Text modifiers={[font({ size: 13, weight: "semibold" })]}>
          Bundu Family
        </Text>
        <Text modifiers={[font({ size: 14 }), lineLimit(2)]}>
          {props.calling ||
            (props.from ? `${props.from} put up a notice` : "All quiet")}
        </Text>
      </VStack>
    );
  }
  return (
    <VStack
      alignment="leading"
      spacing={6}
      modifiers={[
        containerBackground(dark ? "#131211" : "#f3f3f1", "widget"),
        widgetURL(link),
      ]}
    >
      <Text
        modifiers={[
          font({ size: 13, weight: "semibold" }),
          foregroundStyle(main),
          lineLimit(2),
        ]}
      >
        {props.calling || "Family board"}
      </Text>
      <Text
        modifiers={[
          font({ size: 16 }),
          foregroundStyle(strong),
          lineLimit(environment.widgetFamily === "systemSmall" ? 4 : 3),
          minimumScaleFactor(0.85),
          // Hidden while the phone is locked, for whoever has asked for that.
          privacySensitive(),
        ]}
      >
        {props.notice || "Nothing on the board yet."}
      </Text>
      <Spacer />
      <HStack>
        <Text
          modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1)]}
        >
          {props.from}
        </Text>
        <Spacer />
      </HStack>
    </VStack>
  );
}

function WeatherWidget(props: WeatherFacts, environment: WidgetEnvironment) {
  "widget";
  const dark = environment.colorScheme === "dark";
  const strong = dark ? "#e5e5e3" : "#373635";
  const soft = dark ? "#ccccca" : "#504f4e";
  const link = "family.bundu.home://open/home";

  if (environment.widgetFamily === "accessoryCircular") {
    return (
      <ZStack
        modifiers={[containerBackground("clear", "widget"), widgetURL(link)]}
      >
        <AccessoryWidgetBackground />
        <Text modifiers={[font({ size: 22, weight: "semibold" })]}>
          {props.temp || "–"}
        </Text>
      </ZStack>
    );
  }
  return (
    <VStack
      alignment="leading"
      spacing={2}
      modifiers={[
        containerBackground(dark ? "#131211" : "#f3f3f1", "widget"),
        widgetURL(link),
      ]}
    >
      <Text
        modifiers={[
          font({ size: 13, weight: "semibold" }),
          foregroundStyle(dark ? "#d9cfcc" : "#4e342e"),
          lineLimit(1),
        ]}
      >
        {props.place || "Weather"}
      </Text>
      <Text modifiers={[font({ size: 44 }), foregroundStyle(strong)]}>
        {props.temp || "–"}
      </Text>
      <Spacer />
      <Text
        modifiers={[font({ size: 15 }), foregroundStyle(strong), lineLimit(2)]}
      >
        {props.condition || "Open the app to see it."}
      </Text>
      <HStack>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(soft)]}>
          {props.range}
        </Text>
        <Spacer />
      </HStack>
    </VStack>
  );
}

function CountdownWidget(
  props: CountdownFacts,
  environment: WidgetEnvironment,
) {
  "widget";
  const link = "family.bundu.home://open/home";
  if (environment.widgetFamily === "accessoryCircular") {
    return (
      <ZStack
        modifiers={[containerBackground("clear", "widget"), widgetURL(link)]}
      >
        <AccessoryWidgetBackground />
        <VStack>
          <Text
            modifiers={[
              font({ size: 22, weight: "semibold" }),
              minimumScaleFactor(0.5),
              lineLimit(1),
            ]}
          >
            {props.sleeps}
          </Text>
          <Text modifiers={[font({ size: 10 })]}>
            {props.sleeps === "Today" ? "" : "sleeps"}
          </Text>
        </VStack>
      </ZStack>
    );
  }
  return (
    <VStack
      modifiers={[
        // The family's own brown, by day and by night.
        containerBackground("#4e342e", "widget"),
        widgetURL(link),
      ]}
    >
      <Text
        modifiers={[
          font({ size: 52, weight: "bold", design: "serif" }),
          foregroundStyle("#ffffff"),
          minimumScaleFactor(0.5),
          lineLimit(1),
        ]}
      >
        {props.sleeps}
      </Text>
      <Text
        modifiers={[
          font({ size: 15 }),
          foregroundStyle("#d9cfcc"),
          multilineTextAlignment("center"),
          lineLimit(2),
        ]}
      >
        {props.label}
      </Text>
    </VStack>
  );
}

export interface CallFacts {
  /** "Tino and Rudo", or who is still to come. */
  who: string;
  startedAt: number;
  micOn: boolean;
  /** Where the family's wild dog is, for outside the app. */
  mark: string;
}

function CallActivity(props: CallFacts, environment: LiveActivityEnvironment) {
  "widget";
  const cream = "#d9cfcc";
  const began = new Date(props.startedAt);
  // Calls stop after four hours.
  const ends = new Date(props.startedAt + 4 * 3_600_000);
  const mark = (size: number) => (
    <Image
      uiImage={props.mark}
      modifiers={[
        resizable(),
        renderingMode("template"),
        foregroundStyle(cream),
        frame({ width: size, height: size }),
      ]}
    />
  );
  // Without a width it takes the whole of the small island.
  const time = (size: number, width: number) => (
    <Text
      timerInterval={{ lower: began, upper: ends }}
      countsDown={false}
      modifiers={[
        font({ size, weight: "semibold" }),
        monospacedDigit(),
        multilineTextAlignment("trailing"),
        foregroundStyle(cream),
        frame({ width }),
      ]}
    />
  );
  const names = (
    <Text
      modifiers={[
        font({ size: 17, weight: "semibold" }),
        foregroundStyle("#fafaf9"),
        lineLimit(2),
      ]}
    >
      {props.who}
    </Text>
  );
  const hint = (
    <Text modifiers={[font({ size: 14 }), foregroundStyle("#d6d3d1")]}>
      {environment.isStale
        ? "The call has ended"
        : props.micOn
          ? "Tap to go back to the call"
          : "You are muted. Tap to go back"}
    </Text>
  );
  return {
    banner: (
      <HStack
        spacing={12}
        modifiers={[padding({ all: 16 }), activityBackgroundTint("#1c1917")]}
      >
        {mark(40)}
        <VStack alignment="leading" spacing={2}>
          {names}
          {hint}
        </VStack>
        <Spacer />
        {time(17, 64)}
      </HStack>
    ),
    compactLeading: mark(22),
    compactTrailing: time(14, 46),
    minimal: mark(20),
    expandedLeading: mark(36),
    expandedTrailing: time(16, 60),
    expandedBottom: (
      <VStack spacing={2}>
        {names}
        {hint}
      </VStack>
    ),
  };
}

export const widgets = {
  family: createWidget("FamilyWidget", FamilyWidget),
  weather: createWidget("WeatherWidget", WeatherWidget),
  countdown: createWidget("CountdownWidget", CountdownWidget),
};

export const callActivity = createLiveActivity("CallActivity", CallActivity);
