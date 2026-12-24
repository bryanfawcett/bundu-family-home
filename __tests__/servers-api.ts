/**
 * Stands in for the servers API's Circles and Campfire routes, answering as
 * nyuchi-servers-api does. A person's token is just their id here.
 */
interface Member {
  role: string;
  membershipStatus: string;
}
interface Stored {
  id: string;
  author: string;
  text: string;
}

export const KEY = "nyk_family.nys_test";
const circles = new Map<string, Map<string, Member>>();
const chats = new Map<string, Stored[]>();
const posts = new Map<string, Stored[]>();
let count = 0;

/** Each circle's people, as `person: [role, status]`. */
export function resetServersApi(
  start: Record<string, Record<string, [string, string]>>,
) {
  for (const all of [circles, chats, posts]) all.clear();
  for (const [id, people] of Object.entries(start)) {
    circles.set(
      id,
      new Map(
        Object.entries(people).map(([person, [role, membershipStatus]]) => [
          person,
          { role, membershipStatus },
        ]),
      ),
    );
  }
}

const answer = (status: number, body?: unknown) =>
  body === undefined
    ? new Response(null, { status })
    : Response.json(body, { status });

/** As the API reads times back: in UTC, without saying so. */
const TIME = "2026-12-24T09:00:00.123000";

export async function serversApi(request: Request): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  if (request.headers.get("x-nyuchi-internal-key") !== KEY) return answer(401);
  const person =
    request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const [, , area, ...rest] = pathname.split("/").map(decodeURIComponent);
  const { method } = request;
  const body = request.headers.has("content-type") ? await request.json() : {};

  const inChat = area === "campfire";
  const [circleId, part, target] = inChat
    ? [rest[1].replace("chat-of-", ""), "messages", rest[3]]
    : rest;
  const me = circles.get(circleId)?.get(person);
  const active = me?.membershipStatus === "active";
  const isStaff = active && me.role !== "member";
  // A secret circle is not there at all for anyone who isn't invited.
  if (!me) return answer(inChat ? 403 : 404, {});

  if (!part) return answer(200, { _id: circleId, viewerMembership: me });
  if (part === "join") {
    me.membershipStatus = "active";
    return answer(200, { membership: { ...me, memberPersonId: person } });
  }
  if (!active) return answer(403, {});
  if (part === "conversation") {
    return answer(200, {
      conversation: { _id: `chat-of-${circleId}` },
      created: false,
    });
  }

  const all = inChat ? chats : posts;
  const mine = all.get(circleId) ?? [];
  const render = ({ id, author, text }: Stored) =>
    inChat
      ? { _id: id, senderPersonId: author, content: text, sentAt: TIME }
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
    };
    all.set(circleId, [...mine, stored]);
    return answer(201, render(stored));
  }
  const message = mine.find(({ id }) => id === target);
  if (!message) return answer(404, {});
  if (message.author !== person && !isStaff) return answer(403, {});
  all.set(
    circleId,
    mine.filter((other) => other !== message),
  );
  return inChat ? answer(204) : answer(200, render(message));
}
