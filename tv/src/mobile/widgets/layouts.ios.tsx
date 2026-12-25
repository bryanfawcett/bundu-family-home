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
  widgetAccentedRenderingMode,
  widgetURL,
  activityBackgroundTint,
} from "@expo/ui/swift-ui/modifiers";
import {
  createLiveActivity,
  createWidget,
  type LiveActivityEnvironment,
  type WidgetEnvironment,
} from "expo-widgets";
import type {
  CountdownFacts,
  FamilyFacts,
  SceneFacts,
  WeatherFacts,
} from "./facts";

/**
 * How an iPhone and iPad draw them. Each function runs by itself outside the
 * app, so it can use only its own names, the parts imported here, and its
 * props. The names of the widgets are in app.config.js.
 */

function FamilyWidget(
  props: FamilyFacts & SceneFacts,
  environment: WidgetEnvironment,
) {
  "widget";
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
  const isSmall = environment.widgetFamily === "systemSmall";
  // The words are white in every light, on the shade painted into the picture.
  const night = { dawn: "#0d1442", day: "#002966" }[props.light as string];
  return (
    <ZStack
      modifiers={[
        containerBackground(night ?? "#1a0033", "widget"),
        widgetURL(link),
      ]}
    >
      <Image
        uiImage={`${props.pictures}board_${isSmall ? "small" : "wide"}_${props.light}.webp`}
        modifiers={[resizable(), widgetAccentedRenderingMode("fullColor")]}
      />
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[padding({ all: 16 }), foregroundStyle("#ffffff")]}
      >
        <HStack spacing={6}>
          <Image
            uiImage={`${props.pictures}mark.png`}
            modifiers={[resizable(), frame({ width: 20, height: 20 })]}
          />
          <Text
            modifiers={[
              font({ size: 14, weight: "semibold" }),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {props.calling || props.from || "Family board"}
          </Text>
          <Spacer />
        </HStack>
        <Text
          modifiers={[
            font({ size: isSmall ? 16 : 19, weight: "semibold" }),
            lineLimit(isSmall ? 4 : 3),
            minimumScaleFactor(0.75),
            // Hidden while the phone is locked, for whoever has asked for that.
            privacySensitive(),
          ]}
        >
          {props.notice
            ? props.calling
              ? `${props.from}: ${props.notice}`
              : props.notice
            : "Nothing on the board yet."}
        </Text>
        <Spacer />
      </VStack>
    </ZStack>
  );
}

function WeatherWidget(
  props: WeatherFacts & SceneFacts,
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
        <Text modifiers={[font({ size: 22, weight: "semibold" })]}>
          {props.temp || "–"}
        </Text>
      </ZStack>
    );
  }
  // The words are white in every light, on the shade painted into the picture.
  const night = { dawn: "#0d1442", day: "#002966" }[props.light as string];
  return (
    <ZStack
      modifiers={[
        containerBackground(night ?? "#1a0033", "widget"),
        widgetURL(link),
      ]}
    >
      <Image
        uiImage={`${props.pictures}weather_small_${props.light}.webp`}
        modifiers={[resizable(), widgetAccentedRenderingMode("fullColor")]}
      />
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[padding({ all: 16 }), foregroundStyle("#ffffff")]}
      >
        <HStack spacing={6}>
          <Image
            uiImage={`${props.pictures}mark.png`}
            modifiers={[resizable(), frame({ width: 20, height: 20 })]}
          />
          <Text
            modifiers={[
              font({ size: 14, weight: "semibold" }),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {props.place || "Weather"}
          </Text>
          <Spacer />
        </HStack>
        <HStack>
          <Text modifiers={[font({ size: 48, weight: "medium" })]}>
            {props.temp || "–"}
          </Text>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 14, weight: "semibold" }),
              multilineTextAlignment("trailing"),
              lineLimit(2),
            ]}
          >
            {/* Nothing is known before the app first opens. */}
            {props.range?.replace(" / ", "\n")}
          </Text>
        </HStack>
        <Text
          modifiers={[
            font({ size: 16, weight: "semibold" }),
            lineLimit(1),
            minimumScaleFactor(0.7),
          ]}
        >
          {props.condition || "Open the app"}
        </Text>
        <Spacer />
      </VStack>
    </ZStack>
  );
}

function CountdownWidget(
  props: CountdownFacts & SceneFacts,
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
  // The words are white in every light, on the shade painted into the picture.
  const night = { dawn: "#0d1442", day: "#002966" }[props.light as string];
  return (
    <ZStack
      modifiers={[
        containerBackground(night ?? "#1a0033", "widget"),
        widgetURL(link),
      ]}
    >
      <Image
        uiImage={`${props.pictures}countdown_small_${props.light}.webp`}
        modifiers={[resizable(), widgetAccentedRenderingMode("fullColor")]}
      />
      <VStack
        spacing={0}
        modifiers={[
          padding({ top: 8, horizontal: 12 }),
          foregroundStyle("#ffffff"),
        ]}
      >
        <HStack>
          <Spacer />
          <Text
            modifiers={[
              font({ size: 44, weight: "bold", design: "serif" }),
              minimumScaleFactor(0.5),
              lineLimit(1),
            ]}
          >
            {props.sleeps}
          </Text>
          <Spacer />
        </HStack>
        <Text
          modifiers={[
            font({ size: 15, weight: "semibold" }),
            multilineTextAlignment("center"),
            lineLimit(2),
            minimumScaleFactor(0.8),
          ]}
        >
          {props.label}
        </Text>
        <Spacer />
      </VStack>
    </ZStack>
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
          : "You are muted"}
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
