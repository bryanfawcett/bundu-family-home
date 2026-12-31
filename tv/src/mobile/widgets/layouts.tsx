import {
  Box,
  Column,
  Image,
  Row,
  Spacer,
  Text,
} from "@expo/ui/jetpack-compose";
import {
  cornerRadius,
  fillMaxSize,
  height,
  openURL,
  paddingAll,
  size,
  width,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";
import type {
  CountdownFacts,
  FamilyFacts,
  SceneFacts,
  WeatherFacts,
} from "./facts";

/**
 * How Android draws them. Each function runs by itself outside the app, so it
 * can use only its own names, the parts imported here, and its props. The names
 * of the widgets are in app.config.js, which also puts the pictures in the app.
 */

// The words are white in every light, on the shade painted into the pictures.
function FamilyWidget(props: FamilyFacts & SceneFacts) {
  "widget";
  return (
    <Box
      modifiers={[
        openURL(
          `family.bundu.home://open/${props.calling ? "call" : "family"}`,
        ),
        fillMaxSize(),
        cornerRadius(24),
      ]}
    >
      <Image
        source={{ uri: `widget_board_${props.light}` }}
        contentScale="crop"
        contentDescription={null}
        modifiers={[fillMaxSize()]}
      />
      <Column modifiers={[fillMaxSize(), paddingAll(16)]}>
        <Row verticalAlignment="center">
          <Image
            source={{ uri: "widget_mark" }}
            contentDescription={null}
            modifiers={[size(22, 22)]}
          />
          <Spacer modifiers={[width(6)]} />
          <Text
            color="#ffffff"
            maxLines={1}
            style={{ fontSize: 15, fontWeight: "bold" }}
          >
            {props.calling || props.from || "Family board"}
          </Text>
        </Row>
        <Spacer modifiers={[height(6)]} />
        <Text
          color="#ffffff"
          maxLines={4}
          style={{ fontSize: 18, fontWeight: "bold" }}
        >
          {props.notice
            ? props.calling
              ? `${props.from}: ${props.notice}`
              : props.notice
            : "Nothing on the board yet."}
        </Text>
      </Column>
    </Box>
  );
}

function WeatherWidget(props: WeatherFacts & SceneFacts) {
  "widget";
  return (
    <Box
      modifiers={[
        openURL("family.bundu.home://open/home"),
        fillMaxSize(),
        cornerRadius(24),
      ]}
    >
      <Image
        source={{ uri: `widget_weather_${props.light}` }}
        contentScale="crop"
        contentDescription={null}
        modifiers={[fillMaxSize()]}
      />
      <Column modifiers={[fillMaxSize(), paddingAll(16)]}>
        <Row verticalAlignment="center">
          <Image
            source={{ uri: "widget_mark" }}
            contentDescription={null}
            modifiers={[size(22, 22)]}
          />
          <Spacer modifiers={[width(6)]} />
          <Text
            color="#ffffff"
            maxLines={1}
            style={{ fontSize: 15, fontWeight: "bold" }}
          >
            {props.place || "Weather"}
          </Text>
        </Row>
        <Text color="#ffffff" maxLines={1} style={{ fontSize: 46 }}>
          {props.temp || "–"}
        </Text>
        <Text
          color="#ffffff"
          maxLines={2}
          style={{ fontSize: 16, fontWeight: "bold" }}
        >
          {props.condition || "Open the app"}
        </Text>
        <Text
          color="#ffffff"
          maxLines={1}
          style={{ fontSize: 14, fontWeight: "bold" }}
        >
          {props.range || " "}
        </Text>
      </Column>
    </Box>
  );
}

function CountdownWidget(props: CountdownFacts & SceneFacts) {
  "widget";
  return (
    <Box
      modifiers={[
        openURL("family.bundu.home://open/home"),
        fillMaxSize(),
        cornerRadius(24),
      ]}
    >
      <Image
        source={{ uri: `widget_countdown_${props.light}` }}
        contentScale="crop"
        contentDescription={null}
        modifiers={[fillMaxSize()]}
      />
      <Column
        horizontalAlignment="center"
        modifiers={[fillMaxSize(), paddingAll(14)]}
      >
        <Text
          color="#ffffff"
          maxLines={1}
          style={{
            fontSize: props.sleeps === "Today" ? 36 : 54,
            fontWeight: "bold",
            fontFamily: "serif",
          }}
        >
          {props.sleeps}
        </Text>
        <Text
          color="#ffffff"
          maxLines={2}
          style={{ fontSize: 16, fontWeight: "bold", textAlign: "center" }}
        >
          {props.label}
        </Text>
      </Column>
    </Box>
  );
}

export const widgets = {
  family: createWidget("FamilyWidget", FamilyWidget),
  weather: createWidget("WeatherWidget", WeatherWidget),
  countdown: createWidget("CountdownWidget", CountdownWidget),
};
