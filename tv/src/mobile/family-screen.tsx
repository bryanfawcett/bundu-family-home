import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
} from "../../../lib/family/messages";
import { MAX_NAME_LENGTH } from "../../../lib/family/names";
import { hasRudeWord } from "../../../lib/family/word-filter";
import type { ClockFormat } from "../apple/clock";
import { fonts, Text } from "../apple/text";
import { Blocked } from "./blocked";
import { Conversation, type Draft } from "./chat";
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
import { NotificationsOffer } from "./notification-settings";
import { Reported } from "./reported";
import { StatusCards, type StatusProps } from "./status-cards";
import { useChange, type Change, type Family } from "./use-family";
import { useOnScreen, type NotificationSettings } from "./use-notifications";
import { onCallText } from "./words";
import { Check, ChevronRight, Flag, Users, Video } from "../icons";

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
function JoinForm({
  change,
  known,
}: {
  change: Change;
  /** Their name in every Mukoko app, when they have one. */
  known?: string | null;
}) {
  const [typed, setTyped] = useState("");
  const name = known ?? typed;
  const { busy, problem, run } = useChange(change);
  const [rude, setRude] = useState(false);
  const join = () => {
    setRude(hasRudeWord(name));
    if (name.trim() && !busy && !hasRudeWord(name))
      void run("POST", "join", { name });
  };
  return (
    <>
      <Card>
        {known ? (
          <Words>
            Your family sees this name beside what you write. You can change it
            under Profile.
          </Words>
        ) : (
          <>
            <Words bold>Your name</Words>
            <Input
              accessibilityLabel="Your name"
              autoComplete="name"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              onChangeText={setTyped}
            />
          </>
        )}
        <Problem>{rude ? "Choose another name." : problem}</Problem>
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

const SWITCHES = {
  canWrite: {
    title: "Who can write",
    about:
      "Someone you turn off can still read. To remove anyone's message, hold your finger on it.",
  },
  canSendPhotos: {
    title: "Who can send photos",
    about:
      "It starts off for everyone but parents. Only your family can see the photos, and removing one deletes it.",
  },
} as const;

/** What a parent may turn off or on for each of the others. */
function Allowed({
  what,
  room,
  change,
}: {
  what: keyof typeof SWITCHES;
  room: FamilyRoomView;
  change: Change;
}) {
  const { problem, run } = useChange(change);
  const { title, about } = SWITCHES[what];
  const others = room.members.filter(({ id }) => id !== room.me.id);
  return (
    <Card title={title} description={about}>
      <Problem>{problem}</Problem>
      {others.length === 0 ? (
        <Words>
          Nobody else has joined yet. Ask them to open Family on their own phone
          or tablet and give their name.
        </Words>
      ) : (
        <View>
          {others.map((member) => (
            <ToggleRow
              key={member.id}
              label={member.name}
              checked={!!member[what]}
              onChange={() =>
                void run("PUT", "members", {
                  id: member.id,
                  [what]: !member[what],
                })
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
  const known = status.data?.name;
  return (
    <Page
      title={
        !room
          ? "Family"
          : isWaiting
            ? "A parent goes first"
            : known
              ? `Hello, ${known}`
              : "What is your name?"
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
          <JoinForm change={change} known={known} />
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

/** Leads a parent to what someone asked them to look at. */
function ReportedBar({
  count,
  onPress,
}: {
  count: number;
  onPress: () => void;
}) {
  const colours = useColours();
  if (count === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.callBar,
        styles.reportedBar,
        { backgroundColor: colours.card, borderColor: colours.destructive },
        pressed && styles.pressed,
      ]}
    >
      <Flag size={22} color={colours.destructive} />
      <Words style={styles.fill}>
        {count === 1
          ? "A message was reported"
          : `${count} messages were reported`}
      </Words>
      <ChevronRight size={22} color={colours.muted} />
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
  shown,
  people,
  columns,
  clockFormat,
  asked,
  notifications,
  onPeople,
  onOpenCall,
}: {
  family: Family;
  status: StatusProps["status"];
  /** Who is on the family's call now. */
  onCall: string[];
  /** Whether the family is on the screen. It stays in place when it isn't. */
  shown: boolean;
  /** Shows who is in the family, instead of the messages. */
  people: boolean;
  /** Shows the chat and the board next to each other, instead of in tabs. */
  columns: boolean;
  clockFormat: ClockFormat;
  /** What a notification leads to. Each tap is a new one. */
  asked?: { kind: MessageKind };
  notifications: NotificationSettings;
  onPeople: (shown: boolean) => void;
  onOpenCall: () => void;
}) {
  const colours = useColours();
  const [tab, setTab] = useState<MessageKind>("chat");
  const [answered, setAnswered] = useState(asked);
  if (asked !== answered) {
    setAnswered(asked);
    if (asked) setTab(asked.kind);
  }
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [photo, setPhoto] = useState<string>();
  const [replyTo, setReplyTo] = useState<FamilyMessage>();
  const [under, setUnder] = useState(0);
  const drafts: Record<MessageKind, Draft> = {
    chat: {
      text: message,
      setText: setMessage,
      photo,
      setPhoto,
      replyTo,
      setReplyTo,
    },
    notice: { text: notice, setText: setNotice, setReplyTo },
  };
  const { room, problem, change, act } = family;
  const kinds: MessageKind[] =
    !shown || people || !room?.me.joined
      ? []
      : columns
        ? ["chat", "notice"]
        : [tab];
  useOnScreen(kinds.map((kind) => (kind === "chat" ? "chat" : "board")));

  if (!room?.me.joined) {
    return <BeforeTheMessages family={family} status={status} />;
  }
  if (people) {
    return (
      <Page
        title="People"
        back={{ label: "Chat and board", onPress: () => onPeople(false) }}
      >
        <Reported room={room} change={change} />
        {room.me.isGuardian && (
          <>
            <Allowed what="canWrite" room={room} change={change} />
            <Allowed what="canSendPhotos" room={room} change={change} />
          </>
        )}
        <Blocked room={room} change={change} />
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
      shown={shown}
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
      <ReportedBar
        count={room.reports?.length ?? 0}
        onPress={() => onPeople(true)}
      />
      <NotificationsOffer notifications={notifications} />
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
  reportedBar: { borderWidth: 1 },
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
