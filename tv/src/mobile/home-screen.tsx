import { useContext, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FamilyRoomView } from "../../../lib/family/messages";
import type { Headline, Weather } from "../apple/api";
import { dateText, halfText, timeText } from "../apple/clock";
import { latestMessages, messageNote } from "../apple/family";
import { LightContext, NIGHT } from "../apple/light";
import { NewYearCountdown } from "../apple/new-year-countdown";
import type { Place, Preferences } from "../apple/preferences";
import { fonts, Text } from "../apple/text";
import type { ThemeLook } from "../apple/theme-look";
import { useNow } from "../apple/use-now";
import { WeatherIcon } from "../apple/weather-panel";
import { colors } from "../colors";
import { CallBar } from "./family-screen";
import type { WhereIAm } from "./use-where-i-am";
import { headerHeight } from "./navigation";
import { FootContext } from "./parts";
import { coverScreen } from "./words";

const MESSAGES = 3;
/** A tablet has room for more. */
const WIDE_MESSAGES = 8;
const HEADLINES = 6;

/** The theme's painting, which is as wide as a TV, from its middle. */
function Scenery({ look }: { look: ThemeLook }) {
  const { width, height } = useWindowDimensions();
  const dark = NIGHT[useContext(LightContext)];
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.scenery]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {look.painted ? (
        <>
          <View style={[styles.painting, coverScreen(width, height)]}>
            {look.scene}
          </View>
          {/* Keeps the clock readable over a bright sky. */}
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: `linear-gradient(to bottom, ${dark}d9 0%, ${dark}99 30%, ${dark}00 60%)`,
              },
            ]}
          />
        </>
      ) : (
        look.scene
      )}
    </View>
  );
}

function Panel({
  look,
  title,
  onPress,
  children,
}: {
  look: ThemeLook;
  title: string;
  /** Opens what it is about. */
  onPress?: () => void;
  children: ReactNode;
}) {
  const content = (
    <>
      <Text style={[styles.panelTitle, { color: look.accent }]}>{title}</Text>
      {children}
    </>
  );
  const style = [styles.panel, { backgroundColor: look.panel }];
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

function invitation(room: FamilyRoomView | null, problem: string | null) {
  if (!room) return problem ?? "Getting your family's messages";
  if (!room.me.joined) return "Tap to join your family's chat.";
  return "No messages yet. Tap to say hello!";
}

/** While it can still be asked for, or the last try found nothing. */
const offersWhereIAm = ({ following, place, search }: WhereIAm) =>
  following === "can-ask" ||
  (following === "on" && !place && search !== "idle");

/** The family home on a phone or tablet: the time, the campfire and the weather. */
export function HomeScreen({
  wide,
  preferences,
  look,
  room,
  problem,
  place,
  whereIAm,
  weather,
  headlines,
  onCall,
  onOpenFamily,
  onOpenCall,
}: {
  wide: boolean;
  preferences: Preferences;
  look: ThemeLook;
  room: FamilyRoomView | null;
  /** Why the family can't be reached. */
  problem: string | null;
  place: Place;
  whereIAm: WhereIAm;
  weather: { data: Weather | null; failed: boolean };
  headlines: Headline[];
  /** Who is on the family's call now. */
  onCall: string[];
  onOpenFamily: () => void;
  onOpenCall: () => void;
}) {
  const now = useNow();
  const insets = useSafeAreaInsets();
  const { clockFormat } = preferences;
  // As on the TV, everyone who is signed in can read. A name is for writing.
  const messages = room
    ? latestMessages(room).slice(0, wide ? WIDE_MESSAGES : MESSAGES)
    : [];

  const clock = preferences.clock && (
    <View>
      <View style={styles.time}>
        <Text style={[styles.hours, wide && styles.wideHours]}>
          {timeText(now, clockFormat)}
        </Text>
        {clockFormat === "12h" && (
          <Text style={[styles.half, { color: look.muted }]}>
            {halfText(now)}
          </Text>
        )}
      </View>
      <Text style={[styles.date, { color: look.muted }]}>{dateText(now)}</Text>
      {look.note && (
        <Text style={[styles.note, { color: look.accent }]}>
          {look.note(now)}
        </Text>
      )}
    </View>
  );
  const countdown = preferences.theme === "new-year" && (
    <View style={styles.countdown}>
      <View style={styles.countdownSize}>
        <NewYearCountdown accent={look.accent} small />
      </View>
    </View>
  );
  const campfire = preferences.messages && (
    <View style={styles.campfire}>
      <CallBar names={onCall} onPress={onOpenCall} />
      <Panel look={look} title="Family campfire" onPress={onOpenFamily}>
        {messages.length === 0 && (
          <Text style={styles.text}>{invitation(room, problem)}</Text>
        )}
        {messages.map((message) => (
          <View key={message.id} style={styles.message}>
            <Text style={[styles.small, { color: look.muted }]}>
              <Text style={styles.name}>{message.author.name}</Text>
              {`  ${messageNote(message, clockFormat)}`}
            </Text>
            <Text style={styles.text} numberOfLines={3}>
              {message.text}
            </Text>
          </View>
        ))}
      </Panel>
    </View>
  );
  const weatherPanel = preferences.weather && (
    <Panel look={look} title={place.name}>
      {!weather.data ? (
        <Text style={styles.text}>
          {weather.failed ? "Weather is not available" : "Loading weather"}
        </Text>
      ) : (
        <>
          <View style={styles.nowOutside}>
            <WeatherIcon now code={weather.data.current.code} size={44} />
            <Text style={styles.temperature}>
              {Math.round(weather.data.current.temp)}°
            </Text>
            <Text style={[styles.text, styles.fill]}>
              {weather.data.current.condition}
            </Text>
          </View>
          {weather.data.daily.map((day) => (
            <View
              key={day.date}
              style={styles.day}
              accessible
              accessibilityLabel={`${day.day}, ${day.condition}, high ${Math.round(day.high)}, low ${Math.round(day.low)}`}
            >
              <Text style={[styles.text, styles.fill]}>{day.day}</Text>
              <WeatherIcon code={day.code} size={24} />
              <Text style={[styles.text, styles.degrees, styles.high]}>
                {Math.round(day.high)}°
              </Text>
              <Text
                style={[styles.text, styles.degrees, { color: look.muted }]}
              >
                {Math.round(day.low)}°
              </Text>
            </View>
          ))}
          <Text style={[styles.small, { color: look.muted }]}>
            weather.mukoko.com
          </Text>
        </>
      )}
      {!preferences.place && offersWhereIAm(whereIAm) && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: whereIAm.search === "looking" }}
          disabled={whereIAm.search === "looking"}
          onPress={() => void whereIAm.follow()}
          style={({ pressed }) => [
            styles.whereIAm,
            { borderColor: look.muted },
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.text}>
            {whereIAm.search === "looking"
              ? "Finding where you are"
              : "Show the weather where I am"}
          </Text>
          <Text style={[styles.small, { color: look.muted }]}>
            {whereIAm.search === "lost"
              ? "This device couldn't tell where it is. Try again, or choose a place in your profile."
              : "Uses your rough position, only while the app is open."}
          </Text>
        </Pressable>
      )}
    </Panel>
  );
  const news = preferences.news && (
    <Panel look={look} title="News">
      {headlines.length === 0 && <Text style={styles.text}>No headlines</Text>}
      {headlines.slice(0, HEADLINES).map(({ title, source }) => (
        <View key={title}>
          <Text style={styles.text}>{title}</Text>
          <Text style={[styles.small, { color: look.muted }]}>{source}</Text>
        </View>
      ))}
    </Panel>
  );

  return (
    <View style={styles.fill}>
      <Scenery look={look} />
      <ScrollView
        contentContainerStyle={[
          styles.page,
          wide && styles.widePage,
          {
            paddingTop: insets.top + headerHeight(wide) + 7,
            paddingRight: insets.right + (wide ? 28 : 17),
            paddingBottom: useContext(FootContext),
            paddingLeft: insets.left + (wide ? 28 : 21),
          },
        ]}
      >
        {wide ? (
          <>
            <View style={styles.wideColumn}>
              {clock}
              {countdown}
              {weatherPanel}
            </View>
            <View style={styles.wideColumn}>
              {campfire}
              {news}
            </View>
          </>
        ) : (
          <>
            {clock}
            {countdown}
            {campfire}
            {weatherPanel}
            {news}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const SHRUNK = 0.55;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scenery: { overflow: "hidden", backgroundColor: colors.background },
  painting: { position: "absolute", width: 1920, height: 1080 },
  page: { gap: 21 },
  widePage: { flexDirection: "row", gap: 24 },
  wideColumn: { flex: 1, gap: 24 },
  time: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  hours: {
    color: colors.text,
    fontSize: 72,
    lineHeight: 88,
    fontFamily: fonts.light,
    fontVariant: ["tabular-nums"],
  },
  wideHours: { fontSize: 96, lineHeight: 116 },
  half: { fontSize: 24, fontFamily: fonts.medium },
  date: { fontSize: 22, lineHeight: 30, fontFamily: fonts.medium },
  note: {
    fontSize: 20,
    lineHeight: 28,
    marginTop: 4,
    fontFamily: fonts.semibold,
  },
  // Its shade is wider than the words, and must not dim the clock.
  countdown: { height: 260 * SHRUNK, alignItems: "center", zIndex: -1 },
  countdownSize: {
    width: 600,
    transformOrigin: "50% 0%",
    transform: [{ scale: SHRUNK }],
  },
  campfire: { gap: 12 },
  panel: { gap: 12, padding: 20, borderRadius: 14 },
  pressed: { opacity: 0.8 },
  whereIAm: { borderWidth: 1, borderRadius: 12, padding: 14 },
  panelTitle: { fontSize: 18, lineHeight: 26, fontFamily: fonts.semibold },
  text: { color: colors.text, fontSize: 17, lineHeight: 25 },
  small: { fontSize: 15, lineHeight: 22 },
  message: { gap: 2 },
  name: { fontFamily: fonts.semibold, color: colors.text },
  nowOutside: { flexDirection: "row", alignItems: "center", gap: 14 },
  temperature: {
    color: colors.text,
    fontSize: 48,
    lineHeight: 58,
    fontFamily: fonts.light,
  },
  day: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.15)",
  },
  degrees: { width: 44, textAlign: "right" },
  high: { fontFamily: fonts.semibold },
});
