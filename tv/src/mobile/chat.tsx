import {
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  Alert,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import ArrowDown from "lucide-react-native/icons/arrow-down";
import Key from "lucide-react-native/icons/key";
import SendHorizontal from "lucide-react-native/icons/send-horizontal";
import Trash from "lucide-react-native/icons/trash-2";
import {
  conversationRows,
  type ConversationRow,
} from "../../../lib/family/conversation";
import {
  MAX_TEXT_LENGTH,
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
} from "../../../lib/family/messages";
import { isSealed } from "../seal";
import type { ClockFormat } from "../apple/clock";
import { Text } from "../apple/text";
import { useNow } from "../apple/use-now";
import { ThisDevice } from "./devices";
import { useColours } from "./look";
import { BODY, Button, IconButton, Input, Problem, Words } from "./parts";
import type { Change, Family } from "./use-family";
import { clockTime, sentAt } from "./words";

/**
 * The family's chat and board. A chat looks as people know it from other apps:
 * your own messages on the right, and what one person says in one go together.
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
/** Scrolled up this far, the way back to the newest message shows. */
const FAR = 400;

/** Runs a change, and keeps what to say when it fails. */
export function useChange(change: Change) {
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

/** Removing asks first, because it goes for the whole family. */
function useRemove(message: FamilyMessage, change: Change) {
  const { problem, run } = useChange(change);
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
  /** What holding a message offers. Sharing has the phone's own Copy. */
  const choose = () =>
    Alert.alert("This message", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Copy or share",
        onPress: () =>
          void Share.share({ message: message.text }).catch(() => {}),
      },
      { text: "Remove", style: "destructive", onPress: remove },
    ]);
  return { problem, remove, choose };
}

/** One message. Links in it are only text, never clickable. */
function Bubble({
  row: { message, mine, first, last },
  time,
  canRemove,
  change,
}: {
  row: Extract<ConversationRow, { type: "message" }>;
  time: string;
  canRemove: boolean;
  change: Change;
}) {
  const colours = useColours();
  const { problem, remove, choose } = useRemove(message, change);
  const { name } = message.author;
  const background = mine ? colours.primary : colours.card;
  return (
    <View style={[styles.line, first && styles.newGroup, mine && styles.mine]}>
      <Pressable
        accessible
        accessibilityLabel={`${mine ? "You" : name}, ${time}: ${message.text}`}
        accessibilityHint={canRemove ? "Hold to copy or remove it" : undefined}
        accessibilityActions={
          canRemove ? [{ name: "remove", label: "Remove" }] : undefined
        }
        onAccessibilityAction={remove}
        onLongPress={canRemove ? choose : undefined}
        style={({ pressed }) => [
          styles.bubble,
          mine
            ? [
                { backgroundColor: background, borderColor: background },
                !first && { borderTopRightRadius: NEAR },
                !last && { borderBottomRightRadius: NEAR },
              ]
            : [
                { backgroundColor: background, borderColor: colours.border },
                !first && { borderTopLeftRadius: NEAR },
                !last && { borderBottomLeftRadius: NEAR },
              ],
          pressed && canRemove && styles.pressed,
        ]}
      >
        {first && !mine && (
          <Words bold style={{ color: colours.primary }}>
            {name}
          </Words>
        )}
        {message.seal === "locked" && (
          <Key size={18} color={mine ? colours.onPrimary : colours.muted} />
        )}
        {/* Holding a message picks words to copy, unless it can be removed. */}
        <Words
          selectable={!canRemove}
          style={mine && { color: colours.onPrimary }}
        >
          {message.text}
          {message.seal === "plain" && " (not locked)"}
          {last && (
            <Text style={[styles.time, { color: background }]}>
              {` \u00a0${time.replace(/\s/g, "\u00a0")}`}
            </Text>
          )}
        </Words>
        {last && (
          <Text
            style={[
              styles.time,
              styles.timeEnd,
              { color: mine ? colours.onPrimary : colours.muted },
            ]}
          >
            {time}
          </Text>
        )}
      </Pressable>
      <Problem>{problem}</Problem>
    </View>
  );
}

function Notice({
  message,
  mine,
  time,
  canRemove,
  change,
}: {
  message: FamilyMessage;
  mine: boolean;
  time: string;
  canRemove: boolean;
  change: Change;
}) {
  const colours = useColours();
  const { problem, remove } = useRemove(message, change);
  return (
    <View
      style={[
        styles.noticeCard,
        { backgroundColor: colours.card, borderColor: colours.border },
      ]}
    >
      <View style={styles.noticeTop}>
        <Words style={styles.fill}>
          <Words bold style={{ color: colours.primary }}>
            {mine ? "You" : message.author.name}
          </Words>
          <Text style={[styles.time, { color: colours.muted }]}>
            {`  ${time}`}
          </Text>
        </Words>
        {canRemove && (
          <IconButton
            icon={Trash}
            label={`Remove: ${message.text.slice(0, 40)}`}
            onPress={remove}
          />
        )}
      </View>
      <Words selectable>{message.text}</Words>
      <Problem>{problem}</Problem>
    </View>
  );
}

function DayDivider({ children }: { children: string }) {
  const colours = useColours();
  return (
    <Text
      accessibilityRole="header"
      style={[
        styles.day,
        { color: colours.muted, backgroundColor: colours.open },
      ]}
    >
      {children}
    </Text>
  );
}

/** What someone is writing, kept while they look at something else. */
export interface Draft {
  text: string;
  setText: Dispatch<SetStateAction<string>>;
}

function Composer({
  kind,
  change,
  draft: { text, setText },
  onSent,
}: {
  kind: MessageKind;
  change: Change;
  draft: Draft;
  onSent: () => void;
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
      onSent();
    }
  };

  return (
    <View style={styles.composer}>
      <Problem>{problem}</Problem>
      <View
        style={[
          styles.pill,
          { backgroundColor: colours.card, borderColor: colours.controlBorder },
        ]}
      >
        <Input
          multiline
          accessibilityLabel={label}
          placeholder={label}
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChangeText={setText}
          // iOS keeps the height of the message that was just sent.
          style={[styles.box, text === "" && { height: 20 + 26 * fontScale }]}
        />
        <IconButton
          icon={SendHorizontal}
          label={send}
          primary
          disabled={!text.trim() || busy}
          onPress={() => void submit()}
        />
      </View>
    </View>
  );
}

export function Conversation({
  room,
  kind,
  clockFormat,
  family,
  draft,
  under = 0,
}: {
  room: FamilyRoomView;
  kind: MessageKind;
  clockFormat: ClockFormat;
  family: Family;
  draft: Draft;
  /** How much of the top is under the floating header. */
  under?: number;
}) {
  const now = useNow();
  const today = now.toDateString();
  const list = useRef<FlatList>(null);
  const [far, setFar] = useState(false);
  const { showEarlier, change, act } = family;
  const { me, chat, notices } = room;
  // The newest first, because the chat's list is upside down.
  const rows = useMemo(
    () => conversationRows(chat, me.id, new Date(today)).reverse(),
    [chat, me.id, today],
  );
  const canRemove = (message: FamilyMessage) =>
    message.author.id === me.id || me.isGuardian;
  const toNewest = () => list.current?.scrollToOffset({ offset: 0 });

  const shared = {
    keyboardShouldPersistTaps: "handled",
    keyboardDismissMode: "interactive",
    style: styles.fill,
  } as const;

  return (
    <View style={styles.fill}>
      {(kind === "chat" ? chat : notices).length === 0 ? (
        <View style={[styles.fill, { paddingTop: under }]}>
          <Words style={styles.empty}>{EMPTY[kind]}</Words>
        </View>
      ) : kind === "chat" ? (
        <View style={styles.fill}>
          <FlatList
            {...shared}
            ref={list}
            // Upside down, so that a chat opens at its end and stays there.
            inverted
            data={rows}
            keyExtractor={({ id }) => id}
            renderItem={({ item }) =>
              item.type === "day" ? (
                <DayDivider>{item.label}</DayDivider>
              ) : (
                <Bubble
                  row={item}
                  time={clockTime(item.message.dateCreated, clockFormat)}
                  canRemove={canRemove(item.message)}
                  change={change}
                />
              )
            }
            ListFooterComponent={
              showEarlier && (
                <Button kind="outline" onPress={showEarlier}>
                  Show earlier messages
                </Button>
              )
            }
            // Someone reading further up stays where they are.
            maintainVisibleContentPosition={{
              minIndexForVisible: 0,
              autoscrollToTopThreshold: FAR,
            }}
            scrollEventThrottle={100}
            onScroll={({ nativeEvent }) =>
              setFar(nativeEvent.contentOffset.y > FAR)
            }
            contentContainerStyle={[
              styles.messages,
              // Its bottom is the top.
              { paddingBottom: under + INSET },
            ]}
          />
          {far && (
            <IconButton
              icon={ArrowDown}
              label="Go to the newest message"
              onPress={toNewest}
              style={styles.newest}
              raised
            />
          )}
        </View>
      ) : (
        <FlatList
          {...shared}
          data={notices}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <Notice
              message={item}
              mine={item.author.id === me.id}
              time={sentAt(item.dateCreated, clockFormat, now)}
              canRemove={canRemove(item)}
              change={change}
            />
          )}
          contentContainerStyle={[
            styles.messages,
            styles.notices,
            { paddingTop: under + INSET },
          ]}
        />
      )}
      {kind === "chat" && isSealed(room) && !room.seal?.isIn ? (
        <View style={styles.composer}>
          <ThisDevice room={room} act={act} />
        </View>
      ) : me.canWrite ? (
        <Composer
          kind={kind}
          change={change}
          draft={draft}
          onSent={kind === "chat" ? toNewest : () => {}}
        />
      ) : (
        <Words style={styles.empty}>
          A parent has turned off writing for you. You can still read.
        </Words>
      )}
    </View>
  );
}

// Mzizi's dense spacing: 14 inside a card and between people, 7 within a group.
const INSET = 14;
const ROUND = 21;
/** The corners where one person's messages meet. */
const NEAR = 7;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.7 },
  empty: { padding: 28, textAlign: "center" },
  messages: { paddingHorizontal: INSET, paddingVertical: INSET },
  notices: { gap: INSET },
  line: { maxWidth: "85%", alignSelf: "flex-start", marginTop: 7 },
  newGroup: { marginTop: INSET },
  mine: { alignSelf: "flex-end", alignItems: "flex-end" },
  bubble: {
    paddingHorizontal: INSET,
    paddingVertical: 9,
    borderRadius: ROUND,
    borderWidth: 1,
  },
  time: { fontSize: 14, lineHeight: 24 },
  // The time sits after the last word, or below it when there is no room: a
  // copy in the message's own colour ends the words and keeps its place. Android
  // shows the copy when its colour is "transparent".
  timeEnd: { position: "absolute", right: INSET, bottom: 9 },
  day: {
    alignSelf: "center",
    marginTop: INSET,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 14,
    overflow: "hidden",
    fontSize: 14,
    lineHeight: 21,
  },
  noticeCard: {
    padding: INSET,
    borderRadius: ROUND,
    borderWidth: 1,
  },
  noticeTop: { flexDirection: "row", alignItems: "center" },
  newest: { position: "absolute", right: INSET, bottom: 7 },
  composer: { gap: 7, paddingHorizontal: INSET, paddingBottom: 9 },
  pill: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 3,
    borderRadius: 28,
    borderWidth: 1,
  },
  box: {
    flex: 1,
    maxHeight: 160,
    borderWidth: 0,
    backgroundColor: "transparent",
    fontSize: BODY,
    textAlignVertical: "center",
  },
});
