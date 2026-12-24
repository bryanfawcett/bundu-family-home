import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  AppState,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from "react-native";
import {
  conversationRows,
  type ConversationRow,
} from "../../../lib/family/conversation";
import {
  MAX_TEXT_LENGTH,
  wordsOf,
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
} from "../../../lib/family/messages";
import { reactionsByKey, seenBy } from "../../../lib/family/reactions";
import { hasRudeWord, RUDE_WORD } from "../../../lib/family/word-filter";
import { isSealed } from "../seal";
import type { ClockFormat } from "../apple/clock";
import { fonts, Text } from "../apple/text";
import { useNow } from "../apple/use-now";
import { ThisDevice } from "./devices";
import { useColours } from "./look";
import { BODY, Button, IconButton, Input, Problem, Words } from "./parts";
import { useChange, type Change, type Family } from "./use-family";
import { clockTime, namesText, sentAt } from "./words";
import { ArrowDown, Flag, Key, Send, Trash, X } from "../icons";
import { photoForm } from "./api";
import { canRemove, MessageSheet } from "./message-sheet";
import { MessagePhoto, PhotoViewer } from "./photo";
import { forget, PhotoPicker } from "./photo-picker";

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

/** The message that this one answers. Pressing it goes there. */
function Quote({
  message,
  color,
  onPress,
  onHold,
}: {
  message?: FamilyMessage;
  color: string;
  onPress?: () => void;
  onHold: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      onLongPress={onHold}
      style={[styles.quote, { borderColor: color }]}
    >
      {message && (
        <Text numberOfLines={1} style={[styles.quoteName, { color }]}>
          {message.author.name}
        </Text>
      )}
      <Text numberOfLines={2} style={[styles.quoteWords, { color }]}>
        {message?.text ?? "An earlier message"}
      </Text>
    </Pressable>
  );
}

/** What people answered a message with, and how many of them. */
function Reactions({ given }: { given: ReturnType<typeof reactionsByKey> }) {
  const colours = useColours();
  if (given.length === 0) return null;
  return (
    // The message itself says them out loud.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.reactions}
    >
      {given.map(({ key, names }) => (
        <Text
          key={key}
          style={[
            styles.reaction,
            {
              color: colours.text,
              backgroundColor: colours.card,
              borderColor: colours.border,
            },
          ]}
        >
          {names.length > 1 ? `${key} ${names.length}` : key}
        </Text>
      ))}
    </View>
  );
}

/** One message. Links in it are only text, never clickable. */
function Bubble({
  row: { message, mine, first, last },
  time,
  answers,
  given,
  onChoose,
  onQuote,
  onPhoto,
}: {
  row: Extract<ConversationRow, { type: "message" }>;
  time: string;
  /** The message that this one answers, when it is still among them. */
  answers?: FamilyMessage;
  given: ReturnType<typeof reactionsByKey>;
  onChoose: () => void;
  onQuote: () => void;
  onPhoto: () => void;
}) {
  const colours = useColours();
  const { name } = message.author;
  const words = wordsOf(message);
  const background = mine ? colours.primary : colours.card;
  const color = mine ? colours.onPrimary : colours.text;
  const spoken = [
    `${mine ? "You" : name}, ${time}:`,
    answers && `Answers ${answers.author.name}.`,
    message.photo && "Photo.",
    words,
    ...given.map(({ label, names }) => `${label} from ${namesText(names)}.`),
  ];
  return (
    <View style={[styles.line, first && styles.newGroup, mine && styles.mine]}>
      <Pressable
        accessible
        accessibilityLabel={spoken.filter(Boolean).join(" ")}
        accessibilityHint="Hold for more"
        accessibilityActions={[
          { name: "options", label: "Options" },
          ...(message.photo
            ? [{ name: "photo", label: "Show the photo larger" }]
            : []),
        ]}
        onAccessibilityAction={({ nativeEvent }) =>
          nativeEvent.actionName === "photo" ? onPhoto() : onChoose()
        }
        onLongPress={onChoose}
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
          pressed && styles.pressed,
        ]}
      >
        {first && !mine && (
          <Words bold style={{ color: colours.primary }}>
            {name}
          </Words>
        )}
        {message.replyTo && (
          <Quote
            message={answers}
            color={color}
            onPress={answers && onQuote}
            onHold={onChoose}
          />
        )}
        {message.seal === "locked" && <Key size={18} color={color} />}
        <MessagePhoto message={message} onPress={onPhoto} onHold={onChoose} />
        {(words !== "" || last) && (
          <Words style={{ color }}>
            {words}
            {message.seal === "plain" && " (not locked)"}
            {last && (
              <Text style={[styles.time, { color: background }]}>
                {` \u00a0${time.replace(/\s/g, "\u00a0")}`}
              </Text>
            )}
          </Words>
        )}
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
      <Reactions given={given} />
    </View>
  );
}

function Notice({
  message,
  mine,
  time,
  canRemove,
  onChoose,
}: {
  message: FamilyMessage;
  mine: boolean;
  time: string;
  canRemove: boolean;
  onChoose: () => void;
}) {
  const colours = useColours();
  return (
    <Pressable
      accessible={false}
      onLongPress={onChoose}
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
        <IconButton
          icon={canRemove ? Trash : Flag}
          label={`${canRemove ? "Remove or share" : "Report or share"}: ${message.text.slice(0, 40)}`}
          onPress={onChoose}
        />
      </View>
      <Words>{message.text}</Words>
    </Pressable>
  );
}

/** Under someone's own newest message: who has had it on their screen. */
function SeenBy({ room }: { room: FamilyRoomView }) {
  const colours = useColours();
  if (room.chat.at(-1)?.author.id !== room.me.id) return null;
  const seen = seenBy(room);
  if (seen.length === 0) return null;
  const others = room.circle.length - 1;
  const who = seen.length === others ? "everyone" : namesText(seen);
  return (
    <Text style={[styles.note, styles.seen, { color: colours.muted }]}>
      {others > 1 ? `Seen by ${who}` : "Seen"}
    </Text>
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
  /** Where the photo they picked is on this device. */
  photo?: string;
  setPhoto?: (uri?: string) => void;
  /** The message they are answering. */
  replyTo?: FamilyMessage;
  setReplyTo: (message?: FamilyMessage) => void;
}

function Composer({
  kind,
  me,
  change,
  draft: { text, setText, photo, setPhoto, replyTo, setReplyTo },
  onTyping,
  onSent,
}: {
  kind: MessageKind;
  me: FamilyRoomView["me"];
  change: Change;
  draft: Draft;
  onTyping?: () => void;
  onSent: () => void;
}) {
  const colours = useColours();
  const { busy, problem, run } = useChange(change);
  const [rude, setRude] = useState(false);
  const [photoProblem, setPhotoProblem] = useState("");
  const canSend = (!!text.trim() || !!photo) && !busy;
  const box = useRef<TextInputInstance>(null);
  const { label, send } = WRITE[kind];
  const { fontScale } = useWindowDimensions();

  useEffect(() => {
    if (!replyTo) return;
    // The keyboard doesn't open while the sheet is still closing.
    const timer = setTimeout(() => box.current?.focus(), 400);
    return () => clearTimeout(timer);
  }, [replyTo]);

  const dropPhoto = () => {
    if (photo) forget(photo);
    setPhoto?.(undefined);
  };

  const submit = async () => {
    if (!canSend) return;
    if (hasRudeWord(text)) return setRude(true);
    // What they wrote stays in the box when it fails, ready to send again.
    const sent = photo
      ? await run("POST", "photos", photoForm(photo, text, replyTo?.id))
      : await run("POST", "messages", { kind, text, replyTo: replyTo?.id });
    if (sent) {
      if (photo) dropPhoto();
      // They may have started on the next one.
      setText((now) => (now === text ? "" : now));
      setReplyTo(undefined);
      onSent();
    }
  };

  return (
    <View style={styles.composer}>
      <Problem>{rude ? RUDE_WORD : photoProblem || problem}</Problem>
      {replyTo && (
        <View
          style={[
            styles.answer,
            { backgroundColor: colours.card, borderColor: colours.primary },
          ]}
        >
          <Words numberOfLines={1} style={styles.fill}>
            <Words bold>Answer {replyTo.author.name}:</Words> {replyTo.text}
          </Words>
          <IconButton
            icon={X}
            label="Don't answer it"
            onPress={() => setReplyTo(undefined)}
          />
        </View>
      )}
      {photo && (
        <View style={[styles.photo, { backgroundColor: colours.card }]}>
          <Image
            accessibilityLabel="The photo you are about to send"
            source={{ uri: photo }}
            resizeMode="contain"
            style={styles.preview}
          />
          <IconButton
            icon={X}
            label="Don't send this photo"
            disabled={busy}
            onPress={dropPhoto}
          />
        </View>
      )}
      <View
        style={[
          styles.pill,
          { backgroundColor: colours.card, borderColor: colours.controlBorder },
        ]}
      >
        {setPhoto && me.canSendPhotos && (
          <PhotoPicker
            me={me}
            disabled={busy}
            onPick={setPhoto}
            onProblem={setPhotoProblem}
          />
        )}
        <Input
          ref={box}
          multiline
          accessibilityLabel={label}
          placeholder={label}
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChangeText={(next) => {
            setText(next);
            setRude(false);
            onTyping?.();
          }}
          // iOS keeps the height of the message that was just sent.
          style={[styles.box, text === "" && { height: 20 + 26 * fontScale }]}
        />
        <IconButton
          icon={Send}
          label={send}
          primary
          disabled={!canSend}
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
  shown,
  under = 0,
}: {
  room: FamilyRoomView;
  kind: MessageKind;
  clockFormat: ClockFormat;
  family: Family;
  draft: Draft;
  /** Whether it is on the screen. It stays in place when it isn't. */
  shown: boolean;
  /** How much of the top is under the floating header. */
  under?: number;
}) {
  const now = useNow();
  const today = now.toDateString();
  const list = useRef<FlatList>(null);
  const [far, setFar] = useState(false);
  const [sheet, setSheet] = useState<FamilyMessage>();
  const [photo, setPhoto] = useState<FamilyMessage>();
  const { showEarlier, change, act, typing, sayTyping, markSeen } = family;
  const { me, chat, notices, circle, blocked } = room;
  const colours = useColours();
  // The newest first, because the chat's list is upside down.
  const rows = useMemo(
    () => conversationRows(chat, me.id, new Date(today)).reverse(),
    [chat, me.id, today],
  );
  const toNewest = () => list.current?.scrollToOffset({ offset: 0 });
  const toMessage = (id?: string) =>
    list.current?.scrollToIndex({
      index: rows.findIndex((row) => row.id === id),
      viewPosition: 0.5,
    });
  const writers = circle
    .filter(
      ({ id }) => id !== me.id && typing.includes(id) && !blocked?.includes(id),
    )
    .map(({ name }) => name);

  const newest = chat.at(-1);
  const read = room.seen?.find(({ by }) => by === me.id)?.messageId;
  const unread =
    newest && newest.author.id !== me.id && newest.id !== read
      ? newest.id
      : undefined;
  const reading = kind === "chat" && shown && !far;
  // Once the newest message is really in front of them.
  useEffect(() => {
    if (!unread || !reading) return;
    const tell = () => {
      if (AppState.currentState !== "active") return;
      waking.remove();
      markSeen(unread);
    };
    const waking = AppState.addEventListener("change", tell);
    tell();
    return () => waking.remove();
  }, [unread, reading, markSeen]);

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
                  answers={chat.find(({ id }) => id === item.message.replyTo)}
                  given={reactionsByKey(item.message, circle)}
                  onChoose={() => setSheet(item.message)}
                  onQuote={() => toMessage(item.message.replyTo)}
                  onPhoto={() => setPhoto(item.message)}
                />
              )
            }
            // Far from here, it first has to go near it.
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              list.current?.scrollToOffset({
                offset: index * averageItemLength,
              });
              setTimeout(() => toMessage(rows[index]?.id), 300);
            }}
            ListHeaderComponent={<SeenBy room={room} />}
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
              canRemove={canRemove(item, room)}
              onChoose={() => setSheet(item)}
            />
          )}
          contentContainerStyle={[
            styles.messages,
            styles.notices,
            { paddingTop: under + INSET },
          ]}
        />
      )}
      {kind === "chat" && writers.length > 0 && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.note, styles.writing, { color: colours.muted }]}
        >
          {`${namesText(writers)} ${writers.length === 1 ? "is" : "are"} writing\u2026`}
        </Text>
      )}
      {kind === "chat" && isSealed(room) && !room.seal?.isIn ? (
        <View style={styles.composer}>
          <ThisDevice room={room} act={act} />
        </View>
      ) : me.canWrite ? (
        <Composer
          kind={kind}
          me={me}
          change={change}
          draft={draft}
          onTyping={kind === "chat" ? sayTyping : undefined}
          onSent={kind === "chat" ? toNewest : () => {}}
        />
      ) : (
        <Words style={styles.empty}>
          A parent has turned off writing for you. You can still read.
        </Words>
      )}
      {sheet && (
        <MessageSheet
          message={sheet}
          room={room}
          change={change}
          onReply={
            kind === "chat" && me.canWrite
              ? () => {
                  setSheet(undefined);
                  draft.setReplyTo(sheet);
                }
              : undefined
          }
          onClose={() => setSheet(undefined)}
        />
      )}
      {photo && (
        <PhotoViewer message={photo} onClose={() => setPhoto(undefined)} />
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
  quote: {
    marginVertical: 5,
    paddingLeft: 9,
    paddingVertical: 2,
    borderLeftWidth: 4,
    borderRadius: 3,
  },
  quoteName: { fontSize: 15, lineHeight: 22, fontFamily: fonts.semibold },
  quoteWords: { fontSize: 15, lineHeight: 22 },
  reactions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: -5,
    paddingHorizontal: 9,
  },
  reaction: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
    fontSize: 15,
    lineHeight: 22,
  },
  note: { fontSize: 14, lineHeight: 21 },
  seen: { marginTop: 5, paddingHorizontal: 7, textAlign: "right" },
  writing: { paddingHorizontal: INSET + 7, paddingBottom: 3 },
  answer: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: INSET,
    borderLeftWidth: 4,
    borderRadius: 14,
  },
  photo: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 7,
    borderRadius: 14,
  },
  preview: { width: 144, height: 144 },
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
