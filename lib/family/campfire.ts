import { env } from "cloudflare:workers";
import { logger } from "@/lib/utils/logger";
import type { FamilyMessage, MessageKind, Seen } from "./messages";
import { realName } from "./names";

/**
 * A family is a private circle in Mukoko: the people. Its campfire is that
 * circle's chat, and its board is what they post to the circle. Both are
 * reached through the servers API over a private binding. This app's key says
 * which app is asking, and the person's own sign-in says who: the API decides
 * what they may read and write.
 */

const TIMEOUT_MS = 10_000;
/** The most chat messages the API returns at a time. */
const PAGE = 200;
/** The board keeps older notices; it only shows this many. */
const MAX_NOTICES = 100;
/**
 * Each person's way to their circle's chat, once the API has seated them in it.
 * It never changes, so asking again for every view would be a wasted call.
 */
const seats = new Map<string, string>();
/** The people who look after a circle: a family's parents. */
const KEEPERS = ["owner", "admin", "moderator"];

/** The API said no. Anything else that goes wrong is a plain error. */
export class RefusedError extends Error {
  override name = "RefusedError";
}

/** It doesn't fit what is already there, or someone changed it first. */
export class ConflictError extends Error {
  override name = "ConflictError";
}

/** They signed in, but Mukoko has no profile for that account. */
export class NoProfileError extends RefusedError {
  override name = "NoProfileError";
}

/** A message whose author is still only an id. */
export type UnsignedMessage = Omit<FamilyMessage, "author"> & {
  authorId: string;
};

interface ChatMessage {
  _id: string;
  senderPersonId: string;
  content: string;
  sentAt: string;
  replyToMessageId?: string | null;
  reactions?: { reactorPersonId: string; key: string }[];
}

interface ReadReceipt {
  readerPersonId: string;
  lastReadMessageId: string;
  lastReadSequence: number;
}

const asSeen = (receipt: ReadReceipt): Seen => ({
  by: receipt.readerPersonId,
  messageId: receipt.lastReadMessageId,
  sequence: receipt.lastReadSequence,
});

interface Post {
  _id: string;
  authorPersonId: string;
  headline: string | null;
  articleBody: string | null;
  datePublished: string;
}

interface Circle {
  _id: string;
  viewerMembership: { role: string; membershipStatus: string } | null;
}

/** The API leaves the zone off times that it reads back. They are in UTC. */
const inUtc = (time: string) =>
  /(Z|[+-]\d\d:\d\d)$/.test(time) ? time : `${time}Z`;

/** Asks the servers API as this person, from this app. */
export async function callApi<T>(
  accessToken: string,
  method: string,
  path: string,
  body?: object,
  timeout = TIMEOUT_MS,
): Promise<T> {
  // The binding decides where this goes; the host is never looked up.
  const response = await env.SERVERS_API.fetch(
    new Request(`https://servers-api/v1/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "X-Nyuchi-Internal-Key": process.env.SERVERS_API_KEY ?? "",
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    }),
  );
  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as T;
  }
  const problem = `Servers API: ${response.status} for ${method} ${path}`;
  if (![403, 404, 409].includes(response.status)) throw new Error(problem);
  const { code, detail } = await response.json().catch(() => ({}));
  if (response.status === 409) {
    throw new ConflictError(`${problem}: ${detail ?? "no reason given"}`);
  }
  throw code === "person_not_found"
    ? new NoProfileError(problem)
    : new RefusedError(problem);
}

/** Someone in the family, by the name every Mukoko app has for them. */
export interface NamedPerson {
  id: string;
  /** Null when they haven't said. */
  name: string | null;
}

/** The person's own name, as every Mukoko app has it. */
export async function readOwnName(accessToken: string): Promise<string | null> {
  const { data } = await callApi<{ data: { name: string | null } }>(
    accessToken,
    "GET",
    "identity/person/me/profile",
  );
  return realName(data.name);
}

interface Point {
  lat: number;
  lon: number;
}

/** A display waits for this, and has a guess to show without it. */
const PLACES_TIMEOUT_MS = 3_000;

/**
 * Where the person's own home and work are, to about a kilometre. The API
 * never says the address itself here, and has neither for a child.
 */
export async function readOwnPlaces(
  accessToken: string,
): Promise<{ home: Point | null; work: Point | null }> {
  const { data } = await callApi<{
    data: { home: Point | null; work: Point | null };
  }>(
    accessToken,
    "GET",
    "identity/person/me/address-positions",
    undefined,
    PLACES_TIMEOUT_MS,
  );
  return data;
}

/** Changes the person's own name in every Mukoko app. */
export async function changeOwnName(
  accessToken: string,
  name: string,
): Promise<NamedPerson> {
  const { data } = await callApi<{ data: { id: string; name: string } }>(
    accessToken,
    "PATCH",
    "identity/person/me/profile",
    { name },
  );
  return { id: data.id, name: data.name };
}

/**
 * Gives this person their place in the circle that belongs to their WorkOS
 * organization, starting it if they are its first parent. WorkOS says who is in
 * the family and who is a parent. Returns null when another parent has to go
 * first, which a parent is only told when one of them started the circle.
 * `circleId` is the one a parent here started before circles had a family.
 */
export async function takePlace(
  accessToken: string,
  circleId: string | null,
  isGuardian: boolean,
): Promise<{
  circleId: string;
  personId: string;
  /** Null when the API can't say who is in the family. */
  people: NamedPerson[] | null;
} | null> {
  try {
    const { circle, membership, people } = await callApi<{
      circle: { _id: string };
      membership: { memberPersonId: string };
      people?: { _id: string; name: string | null }[] | null;
    }>(accessToken, "PUT", "circles/family", {
      // It says nothing about which family this is.
      name: "Family",
      ...(circleId && { circle_id: circleId }),
    });
    return {
      circleId: circle._id,
      personId: membership.memberPersonId,
      people:
        people?.map(({ _id, name }) => ({ id: _id, name: realName(name) })) ??
        null,
    };
  } catch (error) {
    if (!(error instanceof ConflictError)) throw error;
    logger.warn(error.message, { isGuardian });
    if (isGuardian && !circleId) throw error;
    return null;
  }
}

export class Campfire {
  private readonly circle: string;
  /** This person in this circle. */
  private readonly seat: string;

  constructor(
    circleId: string,
    userId: string,
    private readonly accessToken: string,
  ) {
    this.circle = `circles/${encodeURIComponent(circleId)}`;
    this.seat = `${this.circle} ${userId}`;
  }

  /** This person's place in the circle, and whether they look after it. */
  async membership() {
    try {
      const { viewerMembership } = await this.call<Circle>("GET", this.circle);
      const joined = viewerMembership?.membershipStatus === "active";
      return {
        joined,
        isKeeper: joined && KEEPERS.includes(viewerMembership.role),
      };
    } catch (error) {
      if (!(error instanceof RefusedError)) throw error;
      // The circle is a secret to anyone who isn't in it.
      return { joined: false, isKeeper: false };
    }
  }

  /** The newest chat messages, newest first. */
  async chat(count: number): Promise<UnsignedMessage[]> {
    const path = `${await this.conversation()}/messages`;
    const pages: Promise<{ data: ChatMessage[] }>[] = [];
    for (let offset = 0; offset < count; offset += PAGE) {
      const limit = Math.min(PAGE, count - offset);
      pages.push(
        this.call(
          "GET",
          `${path}?limit=${limit}&offset=${offset}&include=reactions`,
        ),
      );
    }
    // A message sent between two pages would show on both.
    const byId = new Map(
      (await Promise.all(pages))
        .flatMap(({ data }) => data)
        .map((message) => [message._id, message]),
    );
    return [...byId.values()].map((message) => ({
      id: message._id,
      kind: "chat",
      text: message.content,
      dateCreated: inUtc(message.sentAt),
      authorId: message.senderPersonId,
      ...(message.replyToMessageId && { replyTo: message.replyToMessageId }),
      reactions: (message.reactions ?? []).map(({ reactorPersonId, key }) => ({
        by: reactorPersonId,
        key,
      })),
    }));
  }

  /** How far each person has read in the chat. */
  async seen(): Promise<Seen[]> {
    const { data } = await this.call<{ data: ReadReceipt[] }>(
      "GET",
      `${await this.conversation()}/read`,
    );
    return data.map(asSeen);
  }

  async markSeen(messageId: string): Promise<Seen> {
    const id = encodeURIComponent(messageId);
    const { read_receipt } = await this.call<{ read_receipt: ReadReceipt }>(
      "POST",
      `${await this.conversation()}/read?message_id=${id}`,
    );
    return asSeen(read_receipt);
  }

  /** Their one reaction to a chat message, or none. */
  async react(messageId: string, key: string | null) {
    const id = encodeURIComponent(messageId);
    const path = `${await this.conversation()}/messages/${id}/reaction`;
    await (key === null
      ? this.call("DELETE", path)
      : this.call("PUT", path, { key }));
  }

  /** The newest notices, newest first. */
  async notices(): Promise<UnsignedMessage[]> {
    const { data } = await this.call<{ data: Post[] }>(
      "GET",
      `${this.circle}/posts?limit=${MAX_NOTICES}`,
    );
    return data.map((post) => ({
      id: post._id,
      kind: "notice",
      text: [post.headline, post.articleBody].filter(Boolean).join("\n"),
      dateCreated: inUtc(post.datePublished),
      authorId: post.authorPersonId,
    }));
  }

  /** Returns the new message's id. */
  async say(
    kind: MessageKind,
    text: string,
    replyTo?: string,
  ): Promise<string> {
    const { _id } = await (kind === "notice"
      ? this.call<Post>("POST", `${this.circle}/posts`, { article_body: text })
      : this.call<ChatMessage>(
          "POST",
          `${await this.conversation()}/messages`,
          {
            content: text,
            ...(replyTo && { reply_to_message_id: replyTo }),
          },
        ));
    return _id;
  }

  /** People take down their own, and a keeper takes down anyone's. */
  async takeDown(kind: MessageKind, messageId: string) {
    const id = encodeURIComponent(messageId);
    await this.call(
      "DELETE",
      kind === "notice"
        ? `${this.circle}/posts/${id}`
        : `${await this.conversation()}/messages/${id}`,
    );
  }

  /** The circle's chat, made the first time and with this person in it. */
  private async conversation(): Promise<string> {
    const known = seats.get(this.seat);
    if (known) return known;
    const open = () =>
      this.call<{ conversation: { _id: string } }>(
        "POST",
        `${this.circle}/conversation`,
      );
    // Two screens opening it at once get in each other's way. Asking again is
    // harmless: it returns the chat that is there.
    const { conversation } = await open().catch((error) => {
      if (error instanceof ConflictError) return open();
      throw error;
    });
    const path = `campfire/conversations/${conversation._id}`;
    seats.set(this.seat, path);
    return path;
  }

  private async call<T>(
    method: string,
    path: string,
    body?: object,
  ): Promise<T> {
    try {
      return await callApi<T>(this.accessToken, method, path, body);
    } catch (error) {
      // Someone who left and came back needs a new seat.
      if (error instanceof RefusedError) seats.delete(this.seat);
      throw error;
    }
  }
}
