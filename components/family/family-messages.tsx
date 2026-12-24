"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { AppNav } from "@/components/layout/app-nav";
import { HomeLink } from "@/components/layout/home-link";
import { Button } from "@/components/ui/button";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { signOut } from "@/lib/auth/sign-out";
import { useFamilyRoom } from "@/lib/family/use-family-room";
import {
  CHAT_PAGE,
  MAX_CHAT,
  type FamilyRoomView,
  type MessageKind,
} from "@/lib/family/messages";
import { cn } from "@/lib/utils";
import { Composer } from "./composer";
import { JoinForm } from "./join-form";
import { MessageItem } from "./message-item";
import { TvMessages } from "./tv-messages";
import { People } from "./people";
import { FamilyStatusCards, WaitingForParent } from "./family-status";

type Tab = MessageKind | "people";

const TABS: { id: Tab; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "notice", label: "Board" },
  { id: "people", label: "People" },
];

const EMPTY: Record<MessageKind, string> = {
  chat: "No messages yet. Say hello!",
  notice:
    "Nothing on the board yet. Put up something for the whole family to see.",
};

function Conversation({
  room,
  kind,
  onEarlier,
}: {
  room: FamilyRoomView;
  kind: MessageKind;
  onEarlier?: () => void;
}) {
  const messages = kind === "chat" ? room.chat : room.notices;
  return (
    <>
      {/* Reversed, so that a chat opens at its end and stays there. */}
      <div
        className={cn(
          "flex min-h-0 flex-1 overflow-y-auto p-4",
          kind === "chat" ? "flex-col-reverse" : "flex-col",
        )}
      >
        <div className="mx-auto w-full max-w-2xl">
          {onEarlier && (
            <Button
              variant="outline"
              onClick={onEarlier}
              className="mb-4 w-full text-base"
            >
              Show earlier messages
            </Button>
          )}
          {messages.length === 0 && (
            <p className="py-8 text-center text-lg">{EMPTY[kind]}</p>
          )}
          <ul aria-live="polite" className="flex flex-col items-start gap-3.5">
            {messages.map((message) => (
              <MessageItem key={message.id} message={message} me={room.me} />
            ))}
          </ul>
        </div>
      </div>
      {room.me.canWrite ? (
        <Composer key={kind} kind={kind} />
      ) : (
        <p className="border-t border-border bg-card p-4 text-center text-lg">
          A parent has turned off writing for you. You can still read.
        </p>
      )}
    </>
  );
}

export function FamilyMessages() {
  const tvApp = useTvApp();
  const [tab, setTab] = useState<Tab>("chat");
  const [chatLimit, setChatLimit] = useState(CHAT_PAGE);
  const { data: room, isError, error } = useFamilyRoom(chatLimit);

  // Nothing of the family's to show, and a reason why.
  const stuck = isError && !room?.me.joined;

  if (tvApp) return <TvMessages room={room} isError={isError} />;

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <HomeLink className="max-md:hidden" />
          <h1 className="mr-auto text-xl">Family</h1>
          <Button variant="ghost" onClick={signOut} className="text-base">
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Sign out
          </Button>
        </div>
        {room?.me.joined && (
          <nav
            aria-label="Family"
            className="mx-auto mt-2 flex max-w-2xl gap-2.5"
          >
            {TABS.map(({ id, label }) => (
              <Button
                key={id}
                variant={tab === id ? "default" : "outline"}
                aria-current={tab === id ? "page" : undefined}
                onClick={() => setTab(id)}
                className="flex-1 rounded-full text-lg"
              >
                {label}
              </Button>
            ))}
          </nav>
        )}
      </header>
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
        ) : tab === "people" ? (
          <People room={room} />
        ) : (
          <Conversation
            key={tab}
            room={room}
            kind={tab}
            onEarlier={
              tab === "chat" && room.hasEarlierChat && chatLimit < MAX_CHAT
                ? () => setChatLimit((limit) => limit + CHAT_PAGE)
                : undefined
            }
          />
        )}
      </main>
      {/* While someone types, a phone's keyboard needs this space. */}
      <AppNav className="static pointer-coarse:[:has(:is(input,textarea):focus)>&]:hidden" />
    </div>
  );
}
