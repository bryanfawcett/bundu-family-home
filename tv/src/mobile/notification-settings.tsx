import { Linking, StyleSheet, View } from "react-native";
import {
  DEFAULT_CHOICES,
  type NotificationKind,
  type QuietTime,
} from "../../../lib/family/notifications";
import type { ClockFormat } from "../apple/clock";
import { Bell, Minus, Plus } from "../icons";
import { useColours } from "./look";
import { Button, Card, IconButton, Problem, ToggleRow, Words } from "./parts";
import { REFUSED, type NotificationSettings } from "./use-notifications";
import { hourText } from "./words";

const KINDS: { id: NotificationKind; label: string; description: string }[] = [
  {
    id: "messages",
    label: "Chat messages",
    description: "When someone writes or sends a photo.",
  },
  {
    id: "replies",
    label: "Answers to you",
    description: "When someone replies to your message.",
  },
  {
    id: "notices",
    label: "Board notices",
    description: "When something new is on the board.",
  },
  {
    id: "calls",
    label: "Family calls",
    description: "When someone starts a call you can join.",
  },
];

/** What it does, before anyone says yes to it. */
const ABOUT =
  "This device tells you who wrote, answered you or started a call. It never shows the message or photo itself.";

/** One end of the quiet time, moved an hour at a time. */
function Hour({
  label,
  hour,
  clockFormat,
  onChange,
}: {
  label: string;
  hour: number;
  clockFormat: ClockFormat;
  onChange: (hour: number) => void;
}) {
  const text = hourText(hour, clockFormat);
  return (
    <View style={styles.hour}>
      <Words style={styles.fill}>{label}</Words>
      <IconButton
        icon={Minus}
        label={`${label}: an hour earlier`}
        raised
        onPress={() => onChange((hour + 23) % 24)}
      />
      <Words
        bold
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${label} ${text}`}
        style={styles.time}
      >
        {text}
      </Words>
      <IconButton
        icon={Plus}
        label={`${label}: an hour later`}
        raised
        onPress={() => onChange((hour + 1) % 24)}
      />
    </View>
  );
}

export function NotificationsPage({
  notifications,
  clockFormat,
}: {
  notifications: NotificationSettings;
  clockFormat: ClockFormat;
}) {
  const { choices, isRefused, problem, change, turnOn, turnOff } =
    notifications;

  if (!choices || isRefused) {
    const isBlocked = isRefused && (!!choices || problem === REFUSED);
    return (
      <Card title="Notifications" description={ABOUT}>
        <Words>
          You choose what you hear about, and nights are quiet. You can turn it
          off here at any time.
        </Words>
        <Problem>{isBlocked ? REFUSED : problem}</Problem>
        <Button
          icon={Bell}
          onPress={() => void (isBlocked ? Linking.openSettings() : turnOn())}
        >
          {isBlocked ? "Open the device's settings" : "Turn on notifications"}
        </Button>
      </Card>
    );
  }

  const { kinds, quiet } = choices;
  const setQuiet = (next: Partial<QuietTime>) => {
    const { from, to } = { ...(quiet ?? DEFAULT_CHOICES.quiet!), ...next };
    // The same hour at both ends would be no quiet time at all.
    if (from !== to) void change({ quiet: { from, to } });
  };
  return (
    <>
      <Card title="Tell me about" description={ABOUT}>
        <View>
          {KINDS.map(({ id, label, description }) => (
            <ToggleRow
              key={id}
              label={label}
              description={description}
              checked={kinds.includes(id)}
              onChange={() =>
                void change({
                  kinds: kinds.includes(id)
                    ? kinds.filter((kind) => kind !== id)
                    : [...kinds, id],
                })
              }
            />
          ))}
        </View>
        <Problem>{problem}</Problem>
      </Card>
      <Card
        title="Quiet time"
        description="Messages still arrive, without a sound. Calls don't."
      >
        <ToggleRow
          label="Quiet at night"
          checked={quiet !== null}
          onChange={() => (quiet ? void change({ quiet: null }) : setQuiet({}))}
        />
        {quiet && (
          <>
            <Hour
              label="From"
              hour={quiet.from}
              clockFormat={clockFormat}
              onChange={(from) => setQuiet({ from })}
            />
            <Hour
              label="Until"
              hour={quiet.to}
              clockFormat={clockFormat}
              onChange={(to) => setQuiet({ to })}
            />
          </>
        )}
      </Card>
      <Button kind="outline" onPress={() => void turnOff()}>
        Turn off notifications
      </Button>
    </>
  );
}

/** Offered once above the chat. Asking the phone itself comes after a yes. */
export function NotificationsOffer({
  notifications: { isOffered, problem, turnOn, decline },
}: {
  notifications: NotificationSettings;
}) {
  const colours = useColours();
  if (!isOffered) return null;
  return (
    <View
      style={[
        styles.offer,
        { backgroundColor: colours.card, borderColor: colours.border },
      ]}
    >
      <Words bold>Hear when your family writes or calls?</Words>
      <Words muted>{ABOUT}</Words>
      <Problem>{problem}</Problem>
      <View style={styles.answers}>
        <Button icon={Bell} onPress={() => void turnOn()}>
          Tell me
        </Button>
        <Button kind="outline" onPress={decline}>
          Not now
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hour: { flexDirection: "row", alignItems: "center", gap: 9 },
  time: { minWidth: 76, textAlign: "center" },
  offer: { gap: 9, padding: 17, borderRadius: 24, borderWidth: 1 },
  answers: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
});
