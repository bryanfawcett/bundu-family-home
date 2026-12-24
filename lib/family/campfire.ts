import { env } from "cloudflare:workers";
import type { FamilyMessage, MessageKind } from "./messages";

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

/** A message whose author is still only an id. */
export type UnsignedMessage = Omit<FamilyMessage, "author"> & {
  authorId: string;
};

interface ChatMessage {
  _id: string;
  senderPersonId: string;
  content: string;
  sentAt: string;
}

interface Post {
  _id: string;
  authorPersonId: string;
  headline: string | null;
  articleBody: string | null;
  datePublished: string;
}

interface Circle {
  viewerMembership: { role: string; membershipStatus: string } | null;
}

/** The API leaves the zone off times that it reads back. They are in UTC. */
const inUtc = (time: string) =>
  /(Z|[+-]\d\d:\d\d)$/.test(time) ? time : `${time}Z`;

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

  /** Whether this person is in the circle, and whether they look after it. */
  async membership(): Promise<{ joined: boolean; isKeeper: boolean }> {
    try {
      const { viewerMembership } = await this.call<Circle>("GET", this.circle);
      const joined = viewerMembership?.membershipStatus === "active";
      return {
        joined,
        isKeeper: joined && KEEPERS.includes(viewerMembership.role),
      };
    } catch (error) {
      if (!(error instanceof RefusedError)) throw error;
      // The circle is a secret to anyone who isn't invited.
      return { joined: false, isKeeper: false };
    }
  }

  /** Accepts the invitation, or changes nothing. Returns the person's id. */
  async join(): Promise<string> {
    const { membership } = await this.call<{
      membership: { memberPersonId: string };
    }>("POST", `${this.circle}/join`);
    return membership.memberPersonId;
  }

  /** The newest chat messages, newest first. */
  async chat(count: number): Promise<UnsignedMessage[]> {
    const path = `${await this.conversation()}/messages`;
    const pages: Promise<{ data: ChatMessage[] }>[] = [];
    for (let offset = 0; offset < count; offset += PAGE) {
      const limit = Math.min(PAGE, count - offset);
      pages.push(this.call("GET", `${path}?limit=${limit}&offset=${offset}`));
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
    }));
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

  async say(kind: MessageKind, text: string) {
    if (kind === "notice") {
      await this.call("POST", `${this.circle}/posts`, {
        article_body: text,
      });
    } else {
      await this.call("POST", `${await this.conversation()}/messages`, {
        content: text,
      });
    }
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
    const { conversation } = await this.call<{ conversation: { _id: string } }>(
      "POST",
      `${this.circle}/conversation`,
    );
    const path = `campfire/conversations/${conversation._id}`;
    seats.set(this.seat, path);
    return path;
  }

  private async call<T>(
    method: string,
    path: string,
    body?: object,
  ): Promise<T> {
    // The binding decides where this goes; the host is never looked up.
    const response = await env.SERVERS_API.fetch(
      new Request(`https://servers-api/v1/${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "X-Nyuchi-Internal-Key": process.env.SERVERS_API_KEY ?? "",
          ...(body && { "Content-Type": "application/json" }),
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
    );
    if (response.ok) {
      return (response.status === 204 ? undefined : await response.json()) as T;
    }
    const problem = `Servers API: ${response.status} for ${method} ${path}`;
    if (response.status === 403 || response.status === 404) {
      // Someone who left and came back needs a new seat.
      seats.delete(this.seat);
      throw new RefusedError(problem);
    }
    throw new Error(problem);
  }
}
