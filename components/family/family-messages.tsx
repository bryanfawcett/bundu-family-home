"use client";

import { useCallback, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ChevronRight,
  Flag,
  Pin,
  Video,
} from "@/components/ui/icons";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import { Button } from "@/components/ui/button";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { CALL_PATH } from "@/lib/calls/protocol";
import { useOnCall } from "@/lib/calls/use-on-call";
import { conversationRows } from "@/lib/family/conversation";
import { useFamilyStatus } from "@/lib/family/status";
import { seenBy } from "@/lib/family/reactions";
import { useMarkSeen } from "@/lib/family/use-mark-seen";
import { useAboveKeyboard } from "@/lib/hooks/use-above-keyboard";
import { sealText, useFamilyRoom } from "@/lib/family/use-family-room";
import {
  CHAT_PAGE,
  MAX_CHAT,
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
} from "@/lib/family/messages";
import { cn } from "@/lib/utils";
import { Composer } from "./composer";
import { ThisDevice } from "./devices";
import { JoinForm } from "./join-form";
import { MessageItem } from "./message-item";
import { TvMessages } from "./tv-messages";
import { People } from "./people";
import { FamilyStatusCards, WaitingForParent } from "./family-status";

const TITLE: Record<MessageKind, string> = { chat: "Chat", notice: "Board" };

const EMPTY: Record<MessageKind, string> = {
  chat: "No messages yet. Say hello!",
  notice:
    "Nothing on the board yet. Put up something for the whole family to see.",
};

/** How far from the newest message counts as reading older ones. */
const AWAY_PX = 200;

const names = new Intl.ListFormat("en", { type: "conjunction" });

const ROUND =
  "flex size-[50px] shrink-0 items-center justify-center rounded-full bg-card shadow-sm ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Under someone's own newest message: who has had it on their screen. */
function SeenBy({ room }: { room: FamilyRoomView }) {
  if (room.chat.at(-1)?.author.id !== room.me.id) return null;
  const seen = seenBy(room);
  if (seen.length === 0) return null;
  const others = room.circle.length - 1;
  return (
    <p className="mt-1 px-2 text-right text-sm text-muted-foreground">
      Seen
      {others > 1 &&
        ` by ${seen.length === others ? "everyone" : names.format(seen)}`}
    </p>
  );
}

function Conversation({
  room,
  kind,
  isOpen,
  typing = [],
  onTyping,
  onEarlier,
  className,
}: {
  room: FamilyRoomView;
  kind: MessageKind;
  /** The one a phone shows, which has room for only one. */
  isOpen: boolean;
  /** The ids of who is writing now. */
  typing?: string[];
  onTyping?: () => void;
  onEarlier?: () => void;
  className?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  /** The newest message when they went to read older ones. */
  const [leftAt, setLeftAt] = useState<string | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<FamilyMessage>();
  const inChat = kind === "chat";
  const isSealed = typeof room.sealedFor === "string";
  const messages = inChat ? room.chat : room.notices;
  const newest = room.chat.at(-1)?.id ?? "";
  const writers = room.circle
    .filter(({ id }) => id !== room.me.id && typing.includes(id))
    .map(({ name }) => name);

  const atNewest = leftAt === null;
  const inView = useCallback(
    () =>
      inChat &&
      atNewest &&
      // Both show where there is room, whichever one is open on a phone.
      (listRef.current?.checkVisibility?.() ?? isOpen),
    [inChat, atNewest, isOpen],
  );
  useMarkSeen(room, inView);

  const toNewest = () => {
    listRef.current?.scrollTo({ top: 0 });
    setLeftAt(null);
  };

  // The chat is upside down, so its end is at 0 and older is below that.
  const onScroll = () => {
    const away = inChat && (listRef.current?.scrollTop ?? 0) < -AWAY_PX;
    setLeftAt((before) => (away ? (before ?? newest) : null));
  };

  const item = (message: FamilyMessage) => ({
    message,
    room,
    chosen: chosenId === message.id,
    onChoose: (chosen: boolean) => setChosenId(chosen ? message.id : null),
    onReply:
      inChat && room.me.canWrite
        ? () => {
            setReplyTo(message);
            setChosenId(null);
          }
        : undefined,
  });

  return (
    <section
      aria-label={TITLE[kind]}
      className={cn("flex min-h-0 min-w-0 flex-col", className)}
    >
      {!inChat && (
        <h2 className="px-[17px] pt-2.5 text-lg max-md:hidden">Board</h2>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {/* What scrolls away fades out, so it never runs into the words above. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-gradient-to-b from-background"
        />
        {/* Reversed, so that a chat opens at its end and stays there. */}
        <div
          ref={listRef}
          onScroll={onScroll}
          className={cn(
            "flex min-h-0 flex-1 overflow-y-auto px-3 pb-[7px] md:px-[17px]",
            inChat ? "flex-col-reverse" : "flex-col",
          )}
        >
          <div className="mx-auto w-full max-w-3xl">
            {onEarlier && (
              <Button
                variant="outline"
                onClick={onEarlier}
                className="mt-3.5 w-full rounded-full text-base"
              >
                Show earlier messages
              </Button>
            )}
            {messages.length === 0 && (
              <p className="px-3 py-8 text-center">{EMPTY[kind]}</p>
            )}
            {messages.length > 0 && (
              <ul aria-live="polite" className="flex flex-col items-start">
                {inChat
                  ? conversationRows(messages, room.me.id, new Date()).map(
                      (row) =>
                        row.type === "day" ? (
                          <li
                            key={row.id}
                            className="mt-3.5 self-center rounded-full bg-card px-3 py-0.5 text-sm font-medium text-muted-foreground"
                          >
                            {row.label}
                          </li>
                        ) : (
                          <MessageItem
                            key={row.id}
                            first={row.first}
                            last={row.last}
                            {...item(row.message)}
                          />
                        ),
                    )
                  : messages.map((message) => (
                      <MessageItem key={message.id} {...item(message)} />
                    ))}
              </ul>
            )}
            {inChat && <SeenBy room={room} />}
          </div>
        </div>
        {leftAt !== null && chosenId === null && (
          <button
            type="button"
            onClick={toNewest}
            className="absolute bottom-2.5 left-1/2 z-10 flex min-h-[45px] -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-foreground px-[17px] text-base font-medium text-background shadow-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <ArrowDown className="size-5" aria-hidden="true" />
            {leftAt === newest ? "Latest" : "New message"}
          </button>
        )}
      </div>
      {writers.length > 0 && (
        <p className="mx-auto w-full max-w-3xl px-[17px] text-sm text-muted-foreground">
          {names.format(writers)} {writers.length === 1 ? "is" : "are"} writing…
        </p>
      )}
      {inChat && isSealed && !room.seal?.isIn ? (
        <div className="px-3 pb-2.5 pt-[7px] md:px-[17px]">
          <ThisDevice room={room} />
        </div>
      ) : room.me.canWrite ? (
        <Composer
          kind={kind}
          me={room.me}
          seal={inChat && isSealed ? (text) => sealText(text, room) : undefined}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(undefined)}
          onTyping={onTyping}
          onSent={() => {
            setReplyTo(undefined);
            toNewest();
          }}
        />
      ) : (
        <p className="px-[17px] py-3 text-center">
          A parent has turned off writing for you. You can still read.
        </p>
      )}
    </section>
  );
}

/** A phone on its side has room for the keyboard and little else. */
const TYPING_SIDEWAYS =
  "[@media(max-height:16rem)]:pointer-coarse:[:has(textarea:focus)>&]:hidden";

/** The family's name and who is in, the way to the call, and Chat or Board. */
function Header({
  room,
  tab,
  peopleOpen,
  onTab,
  onPeople,
}: {
  room: FamilyRoomView | undefined;
  tab: MessageKind;
  peopleOpen: boolean;
  onTab: (tab: MessageKind) => void;
  onPeople: (open: boolean) => void;
}) {
  const { data: status } = useFamilyStatus();
  const onCall = useOnCall();
  const joined = room?.me.joined;
  const count = room?.circle.length ?? 0;
  const title = (
    <h1 className="truncate text-[1.0625rem] font-semibold leading-snug">
      {status?.familyName ?? "Family"}
    </h1>
  );

  return (
    <header
      className={cn(
        TYPING_SIDEWAYS,
        "px-3 pb-[7px] pt-[max(0.625rem,env(safe-area-inset-top))] md:px-[17px] md:pt-2.5",
      )}
    >
      <div className="flex flex-wrap items-center gap-[9px]">
        {peopleOpen && (
          <button
            type="button"
            aria-label="Back to messages"
            onClick={() => onPeople(false)}
            className={ROUND}
          >
            <ArrowLeft className="size-6" aria-hidden="true" />
          </button>
        )}
        {joined && !peopleOpen ? (
          <button
            type="button"
            onClick={() => onPeople(true)}
            className="flex min-h-[50px] min-w-0 flex-1 items-center gap-[9px] rounded-full bg-card px-[17px] py-1 text-left shadow-sm outline-none ring-1 ring-border focus-visible:ring-2 focus-visible:ring-ring md:max-w-sm"
          >
            <span className="min-w-0 flex-1">
              {title}
              <span className="block truncate text-sm text-muted-foreground">
                {count === 1 ? "1 person" : `${count} people`}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </button>
        ) : (
          <div className="min-w-0 flex-1 px-1.5">
            {peopleOpen ? (
              <h1 className="text-xl font-semibold">People</h1>
            ) : (
              title
            )}
          </div>
        )}
        {joined && !peopleOpen && (
          <div
            role="group"
            aria-label="Chat or board"
            className="flex rounded-full bg-muted p-0.5 max-[359px]:order-last max-[359px]:w-full md:hidden"
          >
            {(["chat", "notice"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={tab === kind}
                onClick={() => onTab(kind)}
                className={cn(
                  "min-h-[45px] flex-1 rounded-full px-3 text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  tab === kind &&
                    "bg-primary text-primary-foreground focus-visible:ring-inset focus-visible:ring-primary-foreground",
                )}
              >
                {TITLE[kind]}
              </button>
            ))}
          </div>
        )}
        <a
          href={CALL_PATH}
          aria-label="Family call"
          title="Family call"
          className={cn(ROUND, "md:hidden")}
        >
          <Video className="size-6" aria-hidden="true" />
        </a>
      </div>
      {onCall.length > 0 && (
        <a
          href={CALL_PATH}
          className="mt-[9px] flex min-h-[45px] items-center gap-[9px] rounded-full bg-primary py-1 pl-[17px] pr-1 text-base text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Video className="size-5 shrink-0" aria-hidden="true" />
          <span role="status" className="min-w-0 flex-1 truncate">
            {names.format(onCall)} {onCall.length === 1 ? "is" : "are"} on a
            call
          </span>
          <span className="shrink-0 rounded-full bg-primary-foreground px-[17px] py-1.5 font-semibold text-primary">
            Join
          </span>
        </a>
      )}
      {!peopleOpen && !!room?.reports?.length && (
        <button
          type="button"
          onClick={() => onPeople(true)}
          className="mt-[9px] flex min-h-[45px] w-full items-center gap-[9px] rounded-full bg-warning-bg px-[17px] text-left text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Flag className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            {room.reports.length === 1
              ? "A message was reported"
              : `${room.reports.length} messages were reported`}
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
        </button>
      )}
      {joined &&
        !peopleOpen &&
        tab === "chat" &&
        !room.reports?.length &&
        room.notices[0] && (
          // Beside the chat there is room for the whole board.
          <button
            type="button"
            onClick={() => onTab("notice")}
            className="mt-[9px] flex min-h-[45px] w-full items-center gap-[9px] rounded-full bg-card px-[17px] text-left text-base shadow-sm outline-none ring-1 ring-border focus-visible:ring-2 focus-visible:ring-ring md:hidden pointer-coarse:[:has(textarea:focus)>&]:hidden"
          >
            <Pin className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="sr-only">Newest on the board:</span>
            <span className="min-w-0 flex-1 truncate">
              {room.notices[0].text}
            </span>
          </button>
        )}
    </header>
  );
}

export function FamilyMessages() {
  const tvApp = useTvApp();
  const pageRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<MessageKind>("chat");
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [chatLimit, setChatLimit] = useState(CHAT_PAGE);
  const {
    data: room,
    isError,
    error,
    typing,
    sayTyping,
  } = useFamilyRoom(chatLimit, { canChat: !tvApp });
  useAboveKeyboard(pageRef);

  // Nothing of the family's to show, and a reason why.
  const stuck = isError && !room?.me.joined;

  if (tvApp) return <TvMessages room={room} isError={isError} />;

  return (
    <div
      ref={pageRef}
      className="mzizi-page flex h-dvh flex-col bg-background text-[1.0625rem] text-foreground"
    >
      {/* A phone keeps the room for the chat, whose own header has the family. */}
      <AppHeader className={cn(TYPING_SIDEWAYS, "max-md:hidden")} />
      <Header
        room={room}
        tab={tab}
        peopleOpen={peopleOpen}
        onTab={setTab}
        onPeople={setPeopleOpen}
      />
      <main id="main-content" className="flex min-h-0 flex-1 flex-col">
        {room && !stuck && isError && (
          <p role="status" className="bg-warning-bg p-3 text-center text-base">
            Can&apos;t reach the family right now. These are the last messages
            this device saw.
          </p>
        )}
        {stuck ? (
          <div className="overflow-y-auto">
            <div className="mx-auto max-w-lg space-y-6 p-6 text-lg leading-normal">
              <p role="status">{error.message}</p>
              <FamilyStatusCards />
            </div>
          </div>
        ) : !room ? (
          <p role="status" className="p-8 text-center text-lg">
            Getting your family&apos;s messages
          </p>
        ) : room.me.isWaiting ? (
          <WaitingForParent />
        ) : !room.me.joined ? (
          <div className="overflow-y-auto">
            <JoinForm />
            <div className="mx-auto max-w-lg px-6 pb-8">
              <FamilyStatusCards />
            </div>
          </div>
        ) : peopleOpen ? (
          <People room={room} />
        ) : (
          <div className="flex min-h-0 flex-1">
            <Conversation
              room={room}
              kind="chat"
              isOpen={tab === "chat"}
              typing={typing}
              onTyping={sayTyping}
              className={cn("flex-1", tab !== "chat" && "max-md:hidden")}
              onEarlier={
                room.hasEarlierChat && chatLimit < MAX_CHAT
                  ? () => setChatLimit((limit) => limit + CHAT_PAGE)
                  : undefined
              }
            />
            <Conversation
              room={room}
              kind="notice"
              isOpen={tab === "notice"}
              className={cn(
                "border-border max-md:flex-1 md:w-[38%] md:max-w-md md:border-l",
                tab !== "notice" && "max-md:hidden",
              )}
            />
          </div>
        )}
      </main>
      {/* While someone types, a phone's keyboard needs this space. It stays away
          for the whole form: back in the middle of a tap on the form's button,
          it would take the tap. */}
      <AppNav
        inFlow
        className="pointer-coarse:[:has(form:focus-within)>&]:hidden"
      />
    </div>
  );
}
