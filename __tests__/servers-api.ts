/**
 * Stands in for the servers API's Circles and Campfire routes, answering as
 * nyuchi-servers-api does. A person's token, account and id are the same here,
 * unless `accounts` says whose other account it is.
 */
interface Member {
  role: string;
  membershipStatus: string;
}
interface Stored {
  id: string;
  author: string;
  text: string;
  replyTo?: string;
  reactions: Map<string, string>;
}

/** Whether the API turns this app away, whoever is asking. */
export const app = { refused: false };
const circles = new Map<string, Map<string, Member>>();
const chats = new Map<string, Stored[]>();
const posts = new Map<string, Stored[]>();
/** For each circle's chat, how far each person has read. */
const read = new Map<string, Map<string, string>>();
/** Who WorkOS says is in which family. */
export const sessions = new Map<string, { org: string; isGuardian: boolean }>();
/** What every Mukoko app calls someone. Nobody has said, to begin with. */
export const sharedNames = new Map<string, string>();
/** Where each person's home and work are. "broken" when it can't be read. */
export const positions = new Map<
  string,
  Record<"home" | "work", { lat: number; lon: number } | null> | "broken"
>();
/** What each person saved, exactly as this app sent it. */
export const savedAddresses = new Map<string, Record<string, object | null>>();
export const accounts = new Map<string, string>();
const families = new Map<string, string>();
let count = 0;
let conflicts = 0;

/** The next time someone opens a chat, another screen got there first. */
export function clashOnce() {
  conflicts = 1;
}

export function resetServersApi() {
  app.refused = false;
  const kept = [
    circles,
    chats,
    posts,
    read,
    families,
    accounts,
    sharedNames,
    positions,
    savedAddresses,
  ];
  for (const all of kept) all.clear();
  conflicts = 0;
}

const answer = (status: number, body?: unknown) =>
  body === undefined
    ? new Response(null, { status })
    : Response.json(body, { status });

/** A circle a parent started before circles had a family. */
export function startCircle(owner: string): string {
  const id = `circle-${++count}`;
  circles.set(
    id,
    new Map([[owner, { role: "owner", membershipStatus: "active" }]]),
  );
  return id;
}

/** As the API reads times back: in UTC, without saying so. */
const TIME = "2026-12-24T09:00:00.123000";

export async function serversApi(request: Request): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  // The binding names this app, so a key would be one too many.
  if (app.refused || request.headers.has("x-nyuchi-internal-key")) {
    return answer(401);
  }
  const token =
    request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const person = accounts.get(token) ?? token;
  const [, , area, ...rest] = pathname.split("/").map(decodeURIComponent);
  const { method } = request;
  const body = request.headers.has("content-type") ? await request.json() : {};

  const inChat = area === "campfire";
  const [circleId, part, target] = inChat
    ? [rest[1].replace("chat-of-", ""), rest[2], rest[3]]
    : rest;
  const me = circles.get(circleId)?.get(person);
  const active = me?.membershipStatus === "active";
  const isStaff = active && me.role !== "member";
  if (person === "no-profile") return answer(403, { code: "person_not_found" });
  if (pathname === "/v1/identity/person/me/profile") {
    if (method === "PATCH") sharedNames.set(person, body.name);
    return answer(200, {
      data: { id: person, name: sharedNames.get(person) ?? null },
    });
  }
  if (pathname === "/v1/identity/person/me/address-positions") {
    const data = positions.get(person) ?? { home: null, work: null };
    return data === "broken" ? answer(503) : answer(200, { data });
  }
  if (pathname.startsWith("/v1/identity/person/me/addresses")) {
    const saved = savedAddresses.get(person) ?? {};
    if (method === "GET") {
      return answer(200, {
        data: {
          home: null,
          work: null,
          ...saved,
          can_save: person !== "child",
        },
      });
    }
    if (person === "child") return answer(403, {});
    const kind = pathname.split("/").at(-1) ?? "";
    savedAddresses.set(person, {
      ...saved,
      [kind]: method === "PUT" ? body : null,
    });
    return answer(200, { data: {} });
  }
  if (circleId === "family" && method === "PUT") {
    const session = sessions.get(token);
    if (!session) return answer(403, {});
    const { org, isGuardian } = session;
    if (!families.has(org)) {
      if (!isGuardian) return answer(409, {});
      const theirs = body.circle_id;
      if (theirs && circles.get(theirs)?.get(person)?.role !== "owner") {
        return answer(409, {});
      }
      families.set(org, theirs ?? startCircle(person));
    }
    const id = families.get(org) ?? "";
    const seats = circles.get(id);
    const role = isGuardian ? "admin" : "member";
    const seat = seats?.get(person) ?? { role, membershipStatus: "active" };
    if (seat.role !== "owner") seat.role = role;
    seats?.set(person, seat);
    return answer(200, {
      circle: { _id: id },
      membership: { ...seat, memberPersonId: person },
      people: [...(seats?.keys() ?? [])].map((_id) => ({
        _id,
        name: sharedNames.get(_id) ?? null,
      })),
    });
  }
  // A secret circle is not there at all for anyone who isn't in it.
  if (!me) return answer(inChat ? 403 : 404, {});

  if (!part) return answer(200, { _id: circleId, viewerMembership: me });
  if (!active) return answer(403, {});
  if (part === "conversation") {
    if (conflicts > 0) {
      conflicts -= 1;
      return answer(409, {});
    }
    return answer(200, {
      conversation: { _id: `chat-of-${circleId}` },
      created: false,
    });
  }

  if (part === "read") {
    const receipts = read.get(circleId) ?? new Map<string, string>();
    read.set(circleId, receipts);
    const messages = chats.get(circleId) ?? [];
    const sequence = (id: string) =>
      messages.findIndex((message) => message.id === id) + 1;
    const receipt = (readerPersonId: string, lastReadMessageId: string) => ({
      readerPersonId,
      lastReadMessageId,
      lastReadSequence: sequence(lastReadMessageId),
    });
    if (method === "POST") {
      const requested = searchParams.get("message_id") ?? "";
      if (!sequence(requested)) return answer(404, {});
      const previous = receipts.get(person) ?? "";
      const latest =
        sequence(requested) > sequence(previous) ? requested : previous;
      receipts.set(person, latest);
      return answer(200, { read_receipt: receipt(person, latest) });
    }
    return answer(200, {
      data: [...receipts].map(([by, id]) => receipt(by, id)),
    });
  }

  const all = inChat ? chats : posts;
  const mine = all.get(circleId) ?? [];
  const render = ({ id, author, text, replyTo, reactions }: Stored) =>
    inChat
      ? {
          _id: id,
          senderPersonId: author,
          content: text,
          sentAt: TIME,
          replyToMessageId: replyTo ?? null,
          ...(searchParams.get("include") === "reactions" && {
            reactions: [...reactions].map(([reactorPersonId, key]) => ({
              reactorPersonId,
              key,
            })),
          }),
        }
      : {
          _id: id,
          authorPersonId: author,
          headline: null,
          articleBody: text,
          datePublished: TIME,
        };
  if (method === "GET") {
    const offset = Number(searchParams.get("offset") ?? 0);
    const limit = Number(searchParams.get("limit") ?? 20);
    if (limit < 1 || limit > (inChat ? 200 : 100)) return answer(422, {});
    const data = [...mine].reverse().slice(offset, offset + limit);
    return answer(200, { data: data.map(render), count: data.length });
  }
  if (method === "POST") {
    const stored = {
      id: `m-${++count}`,
      author: person,
      text: inChat ? body.content : body.article_body,
      replyTo: body.reply_to_message_id,
      reactions: new Map<string, string>(),
    };
    all.set(circleId, [...mine, stored]);
    return answer(201, render(stored));
  }
  const message = mine.find(({ id }) => id === target);
  if (!message) return answer(404, {});
  if (inChat && rest[4] === "reaction") {
    if (method === "PUT") message.reactions.set(person, body.key);
    else message.reactions.delete(person);
    return answer(204);
  }
  if (message.author !== person && !isStaff) return answer(403, {});
  all.set(
    circleId,
    mine.filter((other) => other !== message),
  );
  return inChat ? answer(204) : answer(200, render(message));
}
