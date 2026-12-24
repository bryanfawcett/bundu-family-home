import { useState, type Dispatch, type SetStateAction } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Circle from "lucide-react-native/icons/circle";
import CircleCheck from "lucide-react-native/icons/circle-check";
import SendHorizontal from "lucide-react-native/icons/send-horizontal";
import {
  MAX_TEXT_LENGTH,
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
} from "../../../lib/family/messages";
import { MAX_NAME_LENGTH } from "../../../lib/family/names";
import type { ClockFormat } from "../apple/clock";
import { fonts, Text } from "../apple/text";
import { useNow } from "../apple/use-now";
import {
  BODY,
  Button,
  Card,
  Input,
  PageTitle,
  Problem,
  ToggleRow,
  Words,
} from "./parts";
import { useColours } from "./look";
import { StatusCards, type StatusProps } from "./status-cards";
import type { Change, Family } from "./use-family";
import { sentAt } from "./words";

/**
 * The family's chat, message board and people, as on the website
 * (components/family), in the same words. A tablet shows the chat and the board
 * next to each other.
 */

const EMPTY: Record<MessageKind, string> = {
  chat: "No messages yet. Say hello!",
  notice:
    "Nothing on the board yet. Put up something for the whole family to see.",
};
const WRITE: Record<MessageKind, { label: string; send: string }> = {
  chat: { label: "Write a message", send: "Send" },
  notice: { label: "Write a notice", send: "Put up" },
};
const ADVICE = [
  "Everyone in your family here can read it, on the TV too.",
  "Never write passwords, your address or where you are.",
  "Be kind. Ask before you write about someone else.",
  "If something upsets you, tell a grown-up you trust.",
];

/** Runs a change, and keeps what to say when it fails. */
function useChange(change: Change) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (...args: Parameters<Change>) => {
    setBusy(true);
    setProblem("");
    try {
      await change(...args);
      return true;
    } catch (error) {
      setProblem((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, run };
}

/** One chat message or notice. Links in it are only text, never clickable. */
function Message({
  message,
  me,
  time,
  change,
}: {
  message: FamilyMessage;
  me: FamilyRoomView["me"];
  time: string;
  change: Change;
}) {
  const colours = useColours();
  const { problem, run } = useChange(change);
  const mine = message.author.id === me.id;
  const inChat = message.kind === "chat";

  const remove = () =>
    Alert.alert("Remove this for everyone?", undefined, [
      { text: "Keep it", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          void run("DELETE", `messages?kind=${message.kind}&id=${message.id}`),
      },
    ]);

  return (
    <View
      style={[
        styles.message,
        inChat && styles.inChat,
        inChat && mine && styles.mine,
        mine
          ? { backgroundColor: colours.mine, borderColor: colours.mineBorder }
          : { backgroundColor: colours.card, borderColor: colours.border },
      ]}
    >
      <View style={styles.from}>
        <Words bold style={{ color: colours.primary }}>
          {mine ? "You" : message.author.name}
        </Words>
        <Words muted>{time}</Words>
      </View>
      <Words selectable style={styles.said}>
        {message.text}
      </Words>
      {(mine || me.isGuardian) && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove: ${message.text.slice(0, 40)}`}
          onPress={remove}
          style={styles.remove}
        >
          <Words muted style={styles.underlined}>
            Remove
          </Words>
        </Pressable>
      )}
      <Problem>{problem}</Problem>
    </View>
  );
}

/** What someone is writing, kept while they look at something else. */
interface Draft {
  text: string;
  setText: Dispatch<SetStateAction<string>>;
}

function Composer({
  kind,
  change,
  draft: { text, setText },
}: {
  kind: MessageKind;
  change: Change;
  draft: Draft;
}) {
  const colours = useColours();
  const { busy, problem, run } = useChange(change);
  const { label, send } = WRITE[kind];
  const { fontScale } = useWindowDimensions();

  const submit = async () => {
    if (!text.trim() || busy) return;
    // What they wrote stays in the box when it fails, ready to send again.
    if (await run("POST", "messages", { kind, text })) {
      // They may have started on the next one.
      setText((now) => (now === text ? "" : now));
    }
  };

  return (
    <View
      style={[
        styles.composer,
        { backgroundColor: colours.card, borderColor: colours.border },
      ]}
    >
      <Problem>{problem}</Problem>
      <View style={styles.writing}>
        <Input
          multiline
          accessibilityLabel={label}
          placeholder={label}
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChangeText={setText}
          // iOS keeps the height of the message that was just sent.
          style={[styles.box, text === "" && { height: 22 + 26 * fontScale }]}
        />
        <Button
          icon={SendHorizontal}
          disabled={!text.trim() || busy}
          onPress={() => void submit()}
        >
          {send}
        </Button>
      </View>
    </View>
  );
}

function Conversation({
  room,
  kind,
  clockFormat,
  family,
  draft,
}: {
  room: FamilyRoomView;
  kind: MessageKind;
  clockFormat: ClockFormat;
  family: Family;
  draft: Draft;
}) {
  const colours = useColours();
  const now = useNow();
  const inChat = kind === "chat";
  const { showEarlier } = family;
  const messages = inChat ? [...room.chat].reverse() : room.notices;
  return (
    <View style={styles.fill}>
      {messages.length === 0 ? (
        <View style={styles.fill}>
          <Words style={styles.notice}>{EMPTY[kind]}</Words>
        </View>
      ) : (
        <FlatList
          // Upside down, so that a chat opens at its end and stays there.
          inverted={inChat}
          data={messages}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <Message
              message={item}
              me={room.me}
              time={sentAt(item.dateCreated, clockFormat, now)}
              change={family.change}
            />
          )}
          ListFooterComponent={
            inChat && showEarlier ? (
              <Button kind="outline" onPress={showEarlier}>
                Show earlier messages
              </Button>
            ) : undefined
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.messages}
          style={styles.fill}
        />
      )}
      {room.me.canWrite ? (
        <Composer kind={kind} change={family.change} draft={draft} />
      ) : (
        <View
          style={[
            styles.composer,
            { backgroundColor: colours.card, borderColor: colours.border },
          ]}
        >
          <Words style={styles.centre}>
            A parent has turned off writing for you. You can still read.
          </Words>
        </View>
      )}
    </View>
  );
}

/** Asked once, before someone joins. It also says how to stay safe. */
function JoinForm({ change }: { change: Change }) {
  const colours = useColours();
  const [name, setName] = useState("");
  const { busy, problem, run } = useChange(change);
  const join = () => {
    if (name.trim() && !busy) void run("POST", "join", { name });
  };
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: colours.text }]}
      >
        What does your family call you?
      </Text>
      <Input
        accessibilityLabel="Your name"
        placeholder="Your name"
        autoComplete="given-name"
        maxLength={MAX_NAME_LENGTH}
        value={name}
        onChangeText={setName}
      />
      <Problem>{problem}</Problem>
      <View
        style={[
          styles.advice,
          { backgroundColor: colours.mine, borderColor: colours.mineBorder },
        ]}
      >
        <Words bold accessibilityRole="header">
          Before you write
        </Words>
        {ADVICE.map((line) => (
          <View key={line} style={styles.bullet}>
            <Words>{"\u2022"}</Words>
            <Words style={styles.fill}>{line}</Words>
          </View>
        ))}
      </View>
      <Button disabled={!name.trim() || busy} onPress={join}>
        I understand, let me in
      </Button>
    </>
  );
}

/** Where a parent turns someone's writing off or on. */
function Writing({ room, change }: { room: FamilyRoomView; change: Change }) {
  const colours = useColours();
  const { problem, run } = useChange(change);
  const others = room.members.filter(({ id }) => id !== room.me.id);
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: colours.text }]}
      >
        Who can write
      </Text>
      <Words>
        Someone you turn off can still read. You can remove anyone&apos;s
        message with the Remove button under it.
      </Words>
      <Problem>{problem}</Problem>
      {others.length === 0 && (
        <Words>
          Nobody else has joined yet. Ask them to open Family on their own phone
          or tablet and give their name.
        </Words>
      )}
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
    </>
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
      {done ? (
        <CircleCheck size={26} color={colours.primary} />
      ) : (
        <Circle size={26} color={colours.controlBorder} />
      )}
      <Words style={styles.fill}>{children}</Words>
    </View>
  );
}

/** They have given their name, but no parent has opened the family yet. */
function WaitingForParent({ isParent }: { isParent: boolean }) {
  const colours = useColours();
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: colours.text }]}
      >
        A parent goes first
      </Text>
      <Words>
        The family chat and board open when the first parent comes in. You are
        ready, so there is nothing more for you to do.
      </Words>
      <View style={styles.steps}>
        <Step done>You signed in and gave your name.</Step>
        <Step>
          A parent opens Family on their own phone, signs in as themselves and
          gives their name.
        </Step>
        <Step>
          This page lets you in by itself. Leave it open, or come back later.
        </Step>
      </View>
      {isParent && (
        <Card>
          <Words>
            You are a parent too. The parent who first opened this family has to
            come in before you.
          </Words>
        </Card>
      )}
    </>
  );
}

type Tab = "chat" | "notice" | "people";

export function FamilyScreen({
  family,
  status,
  wide,
  clockFormat,
}: {
  family: Family;
  status: StatusProps["status"];
  wide: boolean;
  clockFormat: ClockFormat;
}) {
  const colours = useColours();
  const [chosen, setTab] = useState<Tab>("chat");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const drafts: Record<MessageKind, Draft> = {
    chat: { text: message, setText: setMessage },
    notice: { text: notice, setText: setNotice },
  };
  const { room, problem, change } = family;

  const tabs: { id: Tab; name: string }[] = [
    ...(wide
      ? [{ id: "chat" as const, name: "Messages" }]
      : [
          { id: "chat" as const, name: "Chat" },
          { id: "notice" as const, name: "Board" },
        ]),
    { id: "people" as const, name: "People" },
  ];
  const tab = tabs.some(({ id }) => id === chosen) ? chosen : "chat";

  const conversation = (kind: MessageKind) =>
    room && (
      <Conversation
        key={kind}
        room={room}
        kind={kind}
        clockFormat={clockFormat}
        family={family}
        draft={drafts[kind]}
      />
    );

  return (
    <View style={styles.fill}>
      <View
        style={[
          styles.header,
          { backgroundColor: colours.card, borderColor: colours.border },
        ]}
      >
        <PageTitle>Family</PageTitle>
        {room?.me.joined && (
          <View accessibilityRole="tablist" style={styles.tabs}>
            {tabs.map(({ id, name }) => (
              <Button
                key={id}
                kind={id === tab ? "primary" : "outline"}
                selected={id === tab}
                onPress={() => setTab(id)}
                style={wide ? undefined : styles.fill}
              >
                {name}
              </Button>
            ))}
          </View>
        )}
      </View>
      {room?.me.joined && problem !== null && (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.stale, { backgroundColor: colours.open }]}
        >
          <Words style={styles.centre}>
            Can&apos;t reach the family right now. These are the last messages
            this device saw.
          </Words>
        </View>
      )}
      {!room && problem === null ? (
        <Words style={styles.notice}>Getting your family&apos;s messages</Words>
      ) : !room?.me.joined || tab === "people" ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.form}
        >
          {!room?.me.joined && problem !== null && (
            <Words accessibilityLiveRegion="polite">{problem}</Words>
          )}
          {!room ? null : room.me.isWaiting ? (
            <WaitingForParent isParent={status.data?.isParent === true} />
          ) : !room.me.joined ? (
            <JoinForm change={change} />
          ) : (
            room.me.isGuardian && <Writing room={room} change={change} />
          )}
          <StatusCards status={status} room={room} />
        </ScrollView>
      ) : wide ? (
        <View style={styles.columns}>
          <View style={styles.chatColumn}>{conversation("chat")}</View>
          <View style={[styles.boardColumn, { borderColor: colours.border }]}>
            <Text
              accessibilityRole="header"
              style={[
                styles.heading,
                styles.boardTitle,
                { color: colours.text },
              ]}
            >
              Board
            </Text>
            {conversation("notice")}
          </View>
        </View>
      ) : (
        conversation(tab)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centre: { textAlign: "center" },
  header: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  tabs: { flexDirection: "row", gap: 10 },
  stale: { padding: 12 },
  notice: { padding: 32, textAlign: "center" },
  columns: { flex: 1, flexDirection: "row" },
  chatColumn: { flex: 1 },
  boardColumn: { flex: 1, borderLeftWidth: 1 },
  boardTitle: { paddingHorizontal: 16, paddingTop: 16 },
  heading: { fontSize: 24, lineHeight: 32, fontFamily: fonts.semibold },
  messages: { gap: 14, padding: 16 },
  message: {
    gap: 2,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  inChat: { maxWidth: "85%", alignSelf: "flex-start" },
  mine: { alignSelf: "flex-end" },
  from: { flexDirection: "row", flexWrap: "wrap", columnGap: 12 },
  said: { fontSize: 18 },
  remove: {
    minHeight: 48,
    marginBottom: -10,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  underlined: { textDecorationLine: "underline" },
  composer: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  writing: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  box: {
    flex: 1,
    maxHeight: 160,
    borderRadius: 24,
    fontSize: BODY + 1,
    textAlignVertical: "center",
  },
  form: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 20,
    padding: 24,
  },
  advice: { gap: 8, padding: 20, borderRadius: 14, borderWidth: 1 },
  steps: { gap: 14 },
  bullet: { flexDirection: "row", gap: 10 },
});
