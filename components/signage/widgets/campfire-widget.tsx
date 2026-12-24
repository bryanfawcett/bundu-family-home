"use client";

import { isToday } from "date-fns";
import { Flame, Pin, Edit, Video } from "@/components/ui/icons";
import { Reactions } from "@/components/family/reactions";
import { CALL_PATH } from "@/lib/calls/protocol";
import { useOnCall } from "@/lib/calls/use-on-call";
import { useFamilyRoom } from "@/lib/family/use-family-room";
import {
  MESSAGES_PATH,
  type FamilyMessage,
  type FamilyRoomView,
} from "@/lib/family/messages";

/** More than fit. */
const MESSAGES_SHOWN = 12;
/** More faces than this would touch each other. */
const SEATS = 10;

const time = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

const timeToday = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

const sent = (dateCreated: string) => {
  const date = new Date(dateCreated);
  return (isToday(date) ? timeToday : time).format(date);
};

/** The family sitting in a circle around the fire. */
function Circle({ people }: { people: FamilyRoomView["circle"] }) {
  const seated = people.slice(0, SEATS);
  return (
    <div className="relative h-32 w-60 shrink-0 [@container(max-height:18rem)_or_(max-width:18rem)]:hidden">
      <Flame
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 fill-current text-display-accent"
      />
      <ul aria-label="Around the fire">
        {seated.map(({ id, name }, seat) => {
          const angle = (2 * Math.PI * seat) / seated.length - Math.PI / 2;
          return (
            <li
              key={id}
              className="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-stone-50 text-base font-semibold text-stone-950"
              style={{
                left: `${50 + 42 * Math.cos(angle)}%`,
                top: `${50 + 37 * Math.sin(angle)}%`,
              }}
            >
              <span aria-hidden="true">{[...name][0]?.toUpperCase()}</span>
              <span className="sr-only">{name}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Message({
  message,
  circle,
}: {
  message: FamilyMessage;
  circle: FamilyRoomView["circle"];
}) {
  return (
    <li className="w-full text-xl leading-snug [overflow-wrap:anywhere]">
      <span className="font-semibold text-white">{message.author.name}</span>{" "}
      <span className="text-base text-display-muted">
        <time dateTime={message.dateCreated}>
          {time.format(new Date(message.dateCreated))}
        </time>
      </span>
      <p className="line-clamp-3 text-white/90">{message.text}</p>
      <Reactions message={message} circle={circle} className="gap-x-3" />
    </li>
  );
}

/** The newest notice, in sight however much is said after it. */
function Notice({ message }: { message: FamilyMessage }) {
  return (
    <p className="flex w-full shrink-0 items-start gap-2.5 rounded-xl bg-white/10 px-3.5 py-2 text-xl leading-snug text-white">
      <Pin aria-label="On the board:" className="mt-1 size-5 shrink-0" />
      <span className="line-clamp-2 [overflow-wrap:anywhere]">
        <span className="font-semibold">{message.author.name}</span>{" "}
        {message.text}
      </span>
    </p>
  );
}

/**
 * The family's campfire on a TV: who is around it, and what the chat and the
 * board last said.
 */
function TvCampfire({ room }: { room: FamilyRoomView }) {
  const [notice] = room.notices;
  const messages = [...room.chat].reverse().slice(0, MESSAGES_SHOWN);

  return (
    // Where there is little room, the messages matter more than the
    // circle, and a panel too thin to read shows nothing.
    <div className="h-full [container-type:size]">
      <section
        aria-label="Family campfire"
        className="flex h-full flex-col items-center gap-4 overflow-hidden rounded-xl bg-display-panel p-6 drop-shadow-lg backdrop-blur-md [@container(max-height:5rem)]:hidden"
      >
        <Circle people={room.circle} />
        {notice && <Notice message={notice} />}
        {messages.length > 0 && (
          // From the bottom up. A message that doesn't fit whole wraps into a
          // second column, out of sight.
          <ul className="flex min-h-0 w-full min-w-0 flex-1 flex-col-reverse flex-wrap gap-3 self-stretch overflow-hidden">
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                circle={room.circle}
              />
            ))}
          </ul>
        )}
        {!notice && messages.length === 0 && (
          <p className="text-xl leading-snug text-display-muted">
            {room.me.joined
              ? "No one has said anything yet. Open Family messages on a phone or tablet to start."
              : "Open Family messages on a phone or tablet to join your family here."}
          </p>
        )}
      </section>
    </div>
  );
}

const names = new Intl.ListFormat("en", { type: "conjunction" });

const LINK =
  "pointer-events-auto flex min-h-[45px] shrink-0 items-center gap-2 rounded-full px-[17px] text-base font-semibold outline-none focus-visible:ring-4 focus-visible:ring-display-ring";

/**
 * The campfire in a browser, where people can also answer. It is tighter than
 * on a TV, and with enough width the board has its own side.
 */
function WebCampfire({ room }: { room: FamilyRoomView }) {
  const onCall = useOnCall();
  const [notice] = room.notices;
  const rows = [...room.chat].reverse().slice(0, 30);

  return (
    <div className="h-full [container-type:size]">
      <section
        aria-label="Family campfire"
        className="flex h-full flex-col gap-2.5 overflow-hidden rounded-2xl bg-display-panel p-3.5 text-[1.0625rem] leading-normal text-white drop-shadow-lg backdrop-blur-md [@container(max-height:5rem)]:hidden"
      >
        <div className="flex shrink-0 items-center gap-2.5">
          <Flame
            aria-hidden="true"
            className="size-7 shrink-0 fill-current text-display-accent"
          />
          <ul
            aria-label="Around the fire"
            className="flex h-10 min-w-0 flex-1 flex-wrap content-start overflow-hidden p-0.5"
          >
            {room.circle.map(({ id, name }) => (
              <li
                key={id}
                title={name}
                className="-mr-1.5 flex size-9 items-center justify-center rounded-full bg-stone-50 text-base font-semibold text-stone-950 ring-2 ring-stone-900"
              >
                <span aria-hidden="true">{[...name][0]?.toUpperCase()}</span>
                <span className="sr-only">{name}</span>
              </li>
            ))}
          </ul>
          <a
            href={CALL_PATH}
            className={`${LINK} ${onCall.length > 0 ? "bg-stone-50 text-stone-950" : "bg-white/10"}`}
          >
            <Video className="size-5" aria-hidden="true" />
            {onCall.length > 0 ? "Join" : "Call"}
          </a>
        </div>
        {onCall.length > 0 && (
          <p role="status" className="shrink-0 text-display-accent">
            {names.format(onCall)} {onCall.length === 1 ? "is" : "are"} on a
            call
          </p>
        )}
        {notice && (
          <p className="flex shrink-0 items-start gap-2 rounded-xl bg-white/10 px-3 py-[7px] [@container(min-width:44rem)]:hidden">
            <Pin aria-label="On the board:" className="mt-1 size-4 shrink-0" />
            <span className="line-clamp-2 [overflow-wrap:anywhere]">
              <span className="font-semibold">{notice.author.name}</span>{" "}
              {notice.text}
            </span>
          </p>
        )}
        <div className="flex min-h-0 flex-1 gap-5">
          {rows.length > 0 ? (
            // From the bottom up, and only whole messages, as on a TV.
            <ul className="flex min-w-0 flex-1 flex-col-reverse flex-wrap gap-[7px] overflow-hidden">
              {rows.map((message) => (
                <li key={message.id} className="w-full">
                  <p className="line-clamp-3 [overflow-wrap:anywhere]">
                    <span className="font-semibold">{message.author.name}</span>{" "}
                    <span className="text-white/90">{message.text}</span>{" "}
                    <time
                      dateTime={message.dateCreated}
                      className="whitespace-nowrap text-sm text-display-muted"
                    >
                      {sent(message.dateCreated)}
                    </time>
                  </p>
                  <Reactions message={message} circle={room.circle} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex-1 self-center text-center text-display-muted">
              {room.me.joined
                ? "No one has said anything yet. Say hello!"
                : "Your family talks here. Join them."}
            </p>
          )}
          {notice && (
            <div className="hidden w-[36%] flex-col gap-[7px] border-l border-white/15 pl-5 [@container(min-width:44rem)]:flex">
              <h2 className="shrink-0 font-semibold">Board</h2>
              <ul className="flex min-h-0 flex-1 flex-col flex-wrap gap-[7px] overflow-hidden">
                {room.notices.slice(0, 8).map(({ id, author, text }) => (
                  <li
                    key={id}
                    className="w-full rounded-xl bg-white/10 px-3 py-[7px]"
                  >
                    <p className="line-clamp-4 [overflow-wrap:anywhere]">
                      <span className="font-semibold">{author.name}</span>{" "}
                      {text}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <a
          href={MESSAGES_PATH}
          className={`${LINK} border border-white/60 font-normal`}
        >
          <Edit className="size-5" aria-hidden="true" />
          {!room.me.joined
            ? "Join your family"
            : room.me.canWrite
              ? "Write a message"
              : "Read the messages"}
        </a>
      </section>
    </div>
  );
}

export function CampfireWidget({ tvApp }: { tvApp: boolean }) {
  const { data: room } = useFamilyRoom();
  if (!room) return null;
  return tvApp ? <TvCampfire room={room} /> : <WebCampfire room={room} />;
}
