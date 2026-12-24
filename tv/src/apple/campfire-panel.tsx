import { StyleSheet, View } from "react-native";
import Flame from "lucide-react-native/icons/flame";
import { colors } from "../colors";
import { isSealed } from "../seal";
import { whyLocked } from "../seal/words";
import type { ClockFormat } from "./clock";
import {
  invitation,
  latestMessages,
  messageNote,
  seats,
  type FamilyRoom,
} from "./family";
import { fonts, Text } from "./text";

const CIRCLE = { width: 420, height: 224 };
const SEAT = 64;

/** Who is around the family's fire, and what the chat and board last said. */
export function CampfirePanel({
  room,
  clockFormat,
  panel,
  accent,
  short,
}: {
  room: FamilyRoom;
  clockFormat: ClockFormat;
  /** The theme's panel colour. */
  panel: string;
  /** The theme's colour for the fire. */
  accent: string;
  /** Keeps messages shorter, so more than one fits. */
  short: boolean;
}) {
  const messages = latestMessages(room);
  const isWaiting = room.me.joined && isSealed(room) && !room.seal?.isIn;
  const locked = isWaiting ? whyLocked(room.seal) : null;
  return (
    <View style={[styles.panel, { backgroundColor: panel }]}>
      <View
        style={styles.circle}
        accessible
        accessibilityLabel={`Around the fire: ${room.circle.map(({ name }) => name).join(", ")}`}
      >
        <Flame size={84} color={accent} fill={accent} />
        {seats(room.circle).map(({ id, initial, x, y }) => (
          <View
            key={id}
            style={[
              styles.seat,
              {
                left: x * CIRCLE.width - SEAT / 2,
                top: y * CIRCLE.height - SEAT / 2,
              },
            ]}
          >
            <Text style={styles.initial}>{initial}</Text>
          </View>
        ))}
      </View>
      {locked && (
        <View accessible style={styles.locked}>
          <Text style={styles.text}>
            {locked.words}
            {locked.isOut && " To ask to come back in, open Settings, Account."}
          </Text>
          {locked.code && <Text style={styles.code}>{locked.code}</Text>}
        </View>
      )}
      {messages.length > 0 ? (
        // From the bottom up. A message that doesn't fit whole wraps into a
        // second column, out of sight.
        <View style={styles.messages}>
          {messages.map((message) => (
            <View key={message.id} style={styles.message}>
              <Text style={styles.name} numberOfLines={1}>
                {message.author.name}{" "}
                <Text style={styles.note}>
                  {messageNote(message, clockFormat)}
                </Text>
              </Text>
              <Text style={styles.text} numberOfLines={short ? 2 : 3}>
                {message.text}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>{invitation(room.me)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, gap: 24, padding: 32, borderRadius: 24 },
  circle: {
    ...CIRCLE,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  seat: {
    position: "absolute",
    width: SEAT,
    height: SEAT,
    borderRadius: SEAT / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.text,
  },
  initial: { color: colors.dark, fontSize: 30, fontFamily: fonts.semibold },
  messages: {
    flex: 1,
    flexDirection: "column-reverse",
    flexWrap: "wrap",
    overflow: "hidden",
  },
  message: { width: "100%", paddingTop: 20 },
  name: { color: colors.text, fontSize: 30, fontFamily: fonts.semibold },
  note: { color: colors.muted, fontSize: 24, fontFamily: fonts.regular },
  text: { color: colors.text, fontSize: 30, lineHeight: 42 },
  locked: { gap: 12 },
  code: { color: colors.text, fontSize: 44, fontFamily: fonts.semibold },
  empty: { color: colors.muted, fontSize: 30, lineHeight: 45 },
});
