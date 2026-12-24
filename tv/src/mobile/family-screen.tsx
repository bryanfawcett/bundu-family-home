import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  MAX_TEXT_LENGTH,
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
} from "../../../lib/family/messages";
import { MAX_NAME_LENGTH } from "../../../lib/family/names";
import type { ClockFormat } from "../apple/clock";
import { fonts, Text } from "../apple/text";
import { Conversation, useChange, type Draft } from "./chat";
import { Devices } from "./devices";
import { useColours } from "./look";
import {
  Button,
  Card,
  IconButton,
  Input,
  Page,
  Problem,
  ToggleRow,
  Words,
} from "./parts";
import { StatusCards, type StatusProps } from "./status-cards";
import type { Change, Family } from "./use-family";
import { onCallText } from "./words";
import { Check, Users, Video } from "../icons";

/**
 * The family's chat, message board and people, as on the website
 * (components/family), in the same words.
 */

const ADVICE = [
  "Everyone in your family here can read it, on the TV too.",
  "Never write passwords, your address or where you are.",
  "Be kind. Ask before you write about someone else.",
  "If something upsets you, tell a grown-up you trust.",
];

/** Asked once, before someone joins. It also says how to stay safe. */
function JoinForm({ change }: { change: Change }) {
  const [name, setName] = useState("");
  const { busy, problem, run } = useChange(change);
  const join = () => {
    if (name.trim() && !busy) void run("POST", "join", { name });
  };
  return (
    <>
      <Card>
        <Words bold>Your name</Words>
        <Input
          accessibilityLabel="Your name"
          autoComplete="given-name"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChangeText={setName}
        />
        <Problem>{problem}</Problem>
      </Card>
      <Card title="Before you write">
        {ADVICE.map((line) => (
          <View key={line} style={styles.bullet}>
            <Words>{"\u2022"}</Words>
            <Words style={styles.fill}>{line}</Words>
          </View>
        ))}
      </Card>
      <Button disabled={!name.trim() || busy} onPress={join}>
        I understand, let me in
      </Button>
    </>
  );
}

/** Where a parent turns someone's writing off or on. */
function Writing({ room, change }: { room: FamilyRoomView; change: Change }) {
  const { problem, run } = useChange(change);
  const others = room.members.filter(({ id }) => id !== room.me.id);
  return (
    <Card
      title="Who can write"
      description="Someone you turn off can still read. To remove anyone's message, hold your finger on it."
    >
      <Problem>{problem}</Problem>
      {others.length === 0 ? (
        <Words>
          Nobody else has joined yet. Ask them to open Family on their own phone
          or tablet and give their name.
        </Words>
      ) : (
        <View>
          {others.map(({ id, name, canWrite }) => (
            <ToggleRow
              key={id}
              label={name}
              checked={canWrite}
              onChange={() =>
                void run("PUT", "members", { id, canWrite: !canWrite })
              }
            />
          ))}
        </View>
      )}
    </Card>
  );
}

function Step({ done, children }: { done?: boolean; children: string }) {
  const colours = useColours();
  return (
    <View
      accessible
      accessibilityLabel={done ? `Done: ${children}` : children}
      style={styles.bullet}
    >
      <View
        style={[
          styles.step,
          done
            ? { borderColor: colours.primary, backgroundColor: colours.primary }
            : { borderColor: colours.controlBorder },
        ]}
      >
        {done && <Check size={17} color={colours.onPrimary} />}
      </View>
      <Words style={styles.fill}>{children}</Words>
    </View>
  );
}

/** They have given their name, but no parent has opened the family yet. */
function WaitingForParent({ isParent }: { isParent: boolean }) {
  return (
    <Card title="What happens next">
      <Step done>You signed in and gave your name.</Step>
      <Step>
        A parent opens Family on their own phone, signs in as themselves and
        gives their name.
      </Step>
      <Step>
        This page lets you in by itself. Leave it open, or come back later.
      </Step>
      {isParent && (
        <Words>
          You are a parent too. The parent who first opened this family has to
          come in before you.
        </Words>
      )}
    </Card>
  );
}

function BeforeTheMessages({
  family: { room, problem, change },
  status,
}: {
  family: Family;
  status: StatusProps["status"];
}) {
  const { isWaiting = false } = room?.me ?? {};
  return (
    <Page
      title={
        !room
          ? "Family"
          : isWaiting
            ? "A parent goes first"
            : "What does your family call you?"
      }
      intro={
        isWaiting && (
          <Words>
            The family chat and board open when the first parent comes in. You
            are ready, so there is nothing more for you to do.
          </Words>
        )
      }
    >
      {!room && problem === null && (
        <Words>Getting your family&apos;s messages</Words>
      )}
      {problem !== null && (
        <Words accessibilityLiveRegion="polite">{problem}</Words>
      )}
      {room &&
        (isWaiting ? (
          <WaitingForParent isParent={status.data?.isParent === true} />
        ) : (
          <JoinForm change={change} />
        ))}
      {(room || problem !== null) && (
        <StatusCards status={status} room={room} />
      )}
    </Page>
  );
}

/** Opens the call page, while someone in the family is on a call. */
export function CallBar({
  names,
  onPress,
}: {
  names: string[];
  onPress: () => void;
}) {
  const colours = useColours();
  if (names.length === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.callBar,
        { backgroundColor: colours.primary },
        pressed && styles.pressed,
      ]}
    >
      <Video size={22} color={colours.onPrimary} />
      <Words
        numberOfLines={2}
        style={[styles.fill, { color: colours.onPrimary }]}
      >
        {onCallText(names)}
      </Words>
      <Words bold style={{ color: colours.onPrimary }}>
        Join
      </Words>
    </Pressable>
  );
}

/** The family's name and who is in it. It leads to the people. */
function Title({
  name,
  note,
  onPress,
}: {
  name: string;
  note: string;
  onPress: () => void;
}) {
  const colours = useColours();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${note}`}
      accessibilityHint="Shows the people in your family"
      onPress={onPress}
      style={({ pressed }) => [
        styles.title,
        { backgroundColor: colours.card, borderColor: colours.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.face, { backgroundColor: colours.open }]}>
        <Users size={22} color={colours.primary} />
      </View>
      <View style={styles.fill}>
        <Words bold numberOfLines={1}>
          {name}
        </Words>
        <Text numberOfLines={1} style={[styles.note, { color: colours.muted }]}>
          {note}
        </Text>
      </View>
    </Pressable>
  );
}

export function FamilyScreen({
  family,
  status,
  onCall,
  people,
  columns,
  clockFormat,
  onPeople,
  onOpenCall,
}: {
  family: Family;
  status: StatusProps["status"];
  /** Who is on the family's call now. */
  onCall: string[];
  /** Shows who is in the family, instead of the messages. */
  people: boolean;
  /** Shows the chat and the board next to each other, instead of in tabs. */
  columns: boolean;
  clockFormat: ClockFormat;
  onPeople: (shown: boolean) => void;
  onOpenCall: () => void;
}) {
  const colours = useColours();
  const [tab, setTab] = useState<MessageKind>("chat");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [under, setUnder] = useState(0);
  const drafts: Record<MessageKind, Draft> = {
    chat: { text: message, setText: setMessage },
    notice: { text: notice, setText: setNotice },
  };
  const { room, problem, change, act } = family;

  if (!room?.me.joined) {
    return <BeforeTheMessages family={family} status={status} />;
  }
  if (people) {
    return (
      <Page
        title="People"
        back={{ label: "Chat and board", onPress: () => onPeople(false) }}
      >
        {room.me.isGuardian && <Writing room={room} change={change} />}
        <Devices room={room} act={act} />
        <StatusCards status={status} room={room} />
      </Page>
    );
  }

  const conversation = (kind: MessageKind, top?: number) => (
    <Conversation
      key={kind}
      room={room}
      kind={kind}
      clockFormat={clockFormat}
      family={family}
      draft={drafts[kind]}
      under={top}
    />
  );

  const header = (
    <View
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => setUnder(nativeEvent.layout.height)}
      style={[styles.header, { backgroundColor: colours.background }]}
    >
      <View style={styles.top}>
        <Title
          name={status.data?.familyName ?? "Family"}
          note={
            problem === null
              ? room.circle.map(({ name }) => name).join(", ")
              : "Not connected. These are the last messages seen here."
          }
          onPress={() => onPeople(true)}
        />
        <IconButton
          icon={Video}
          label="Call the family"
          raised
          onPress={onOpenCall}
        />
      </View>
      <CallBar names={onCall} onPress={onOpenCall} />
      {!columns && (
        <View
          accessibilityRole="tablist"
          style={[
            styles.tabs,
            { backgroundColor: colours.card, borderColor: colours.border },
          ]}
        >
          {TABS.map(({ id, name }) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: id === tab }}
              onPress={() => setTab(id)}
              style={[
                styles.tab,
                id === tab && { backgroundColor: colours.primary },
              ]}
            >
              <Words
                bold={id === tab}
                style={id === tab && { color: colours.onPrimary }}
              >
                {name}
              </Words>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );

  if (!columns) {
    return (
      <View style={styles.fill}>
        {conversation(tab, under)}
        {header}
      </View>
    );
  }
  return (
    <View style={styles.columns}>
      <View style={styles.chatColumn}>
        {conversation("chat", under)}
        {header}
      </View>
      <View style={[styles.boardColumn, { borderColor: colours.border }]}>
        <Text
          accessibilityRole="header"
          style={[styles.heading, styles.boardTitle, { color: colours.text }]}
        >
          Board
        </Text>
        {conversation("notice")}
      </View>
    </View>
  );
}

const TABS: { id: MessageKind; name: string }[] = [
  { id: "chat", name: "Chat" },
  { id: "notice", name: "Board" },
];

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.8 },
  // The messages go under it.
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 9 },
  title: {
    flex: 1,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingLeft: 7,
    paddingRight: 17,
    paddingVertical: 3,
    borderRadius: 28,
    borderWidth: 1,
  },
  face: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
  },
  note: { fontSize: 14, lineHeight: 21 },
  callBar: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 17,
    paddingVertical: 7,
    borderRadius: 24,
  },
  tabs: {
    alignSelf: "center",
    flexDirection: "row",
    gap: 3,
    padding: 3,
    borderRadius: 27,
    borderWidth: 1,
  },
  tab: {
    minWidth: 96,
    minHeight: 45,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 17,
    borderRadius: 23,
  },
  columns: { flex: 1, flexDirection: "row" },
  chatColumn: { flex: 3 },
  boardColumn: { flex: 2, borderLeftWidth: 1 },
  boardTitle: { paddingHorizontal: 14, paddingTop: 18 },
  heading: { fontSize: 24, lineHeight: 32, fontFamily: fonts.semibold },
  step: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    borderWidth: 1,
  },
  bullet: { flexDirection: "row", gap: 10 },
});
