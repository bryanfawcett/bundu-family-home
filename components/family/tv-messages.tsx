"use client";

import { QRCodeSVG } from "qrcode.react";
import { BackToDisplay } from "@/components/layout/back-to-display";
import {
  MESSAGES_PATH,
  type FamilyMessage,
  type FamilyRoomView,
} from "@/lib/family/messages";
import { ThisDevice } from "./devices";
import { messageTime } from "./message-item";
import { MessagePhoto } from "./photo";
import { Reactions } from "./reactions";

/** A TV is in everyone's sight, so it shows a photo for only this long. */
const PHOTO_SHOWS_MS = 24 * 60 * 60_000;
const isRecent = ({ dateCreated }: FamilyMessage) =>
  Date.now() - new Date(dateCreated).getTime() < PHOTO_SHOWS_MS;

function List({
  title,
  empty,
  messages,
  circle,
}: {
  title: string;
  empty: string;
  messages: FamilyMessage[];
  circle: FamilyRoomView["circle"];
}) {
  return (
    <section className="min-w-0 flex-1 space-y-[2vmin]">
      <h2 className="text-[1.3em] leading-tight">{title}</h2>
      {messages.length === 0 && <p>{empty}</p>}
      <ul className="space-y-[2vmin]">
        {messages.map((message) => (
          <li
            key={message.id}
            className="rounded-2xl border border-border bg-card p-[2.5vmin]"
          >
            <div className="flex flex-wrap items-baseline gap-x-[1em]">
              <span className="font-semibold text-primary">
                {message.author.name}
              </span>
              <time dateTime={message.dateCreated}>{messageTime(message)}</time>
            </div>
            {isRecent(message) && (
              <MessagePhoto
                message={message}
                className="my-[1vmin] max-h-[45vmin] rounded-xl"
              />
            )}
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
              {message.text}
            </p>
            <Reactions message={message} circle={circle} className="gap-x-3" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** For reading from the sofa, newest first. Everyone writes on a phone. */
export function TvMessages({
  room,
  isError,
}: {
  room: FamilyRoomView | undefined;
  isError: boolean;
}) {
  // A TV never asks for a name, and shows the family's messages without one.
  const isOpen = !!room && (room.me.joined || room.circle.length > 0);
  return (
    <div
      data-mode="dark"
      className="mzizi-page min-h-screen bg-background text-foreground"
    >
      <BackToDisplay onDark />
      <main
        id="main-content"
        className="px-[5vw] pb-[22vmin] pt-[5vmin] text-[clamp(1.125rem,3vmin,2.5rem)] leading-normal"
      >
        <header className="mb-[4vmin] flex items-center justify-between gap-[4vmin]">
          <div>
            <h1 className="font-serif! text-[2em] leading-tight">Family</h1>
            <p>To write something, scan this with your phone or tablet.</p>
            {isError && (
              <p role="status">Can&apos;t get new messages right now.</p>
            )}
          </div>
          <QRCodeSVG
            value={`${window.location.origin}${MESSAGES_PATH}`}
            title="Link for your phone"
            marginSize={2}
            className="h-[24vmin] w-[24vmin] shrink-0 rounded-xl bg-white"
          />
        </header>
        {room && !isOpen && (
          <p role="status">
            {room.me.isWaiting
              ? "Ask a parent to open Family on their phone first. Then the messages show here."
              : "Your phone will ask you to join your family first. Then the messages show here."}
          </p>
        )}
        {isOpen && typeof room.sealedFor === "string" && !room.seal?.isIn && (
          <div className="mb-[4vmin]">
            <ThisDevice room={room} />
          </div>
        )}
        {isOpen && (
          <div className="flex flex-col gap-[4vmin] landscape:flex-row">
            <List
              title="Board"
              empty="Nothing on the board yet."
              messages={room.notices}
              circle={room.circle}
            />
            <List
              title="Chat"
              empty="No messages yet."
              messages={[...room.chat].reverse()}
              circle={room.circle}
            />
          </div>
        )}
      </main>
    </div>
  );
}
