import {
  CHAT_PAGE,
  MAX_CHAT,
  MAX_TEXT_LENGTH,
  readText,
} from "@/lib/family/messages";
import { readBody, reply, withFamilyRoom } from "@/lib/family/session";

/** GET /api/family/messages?chat=50: the chat's latest messages and the board. */
export const GET = withFamilyRoom(async (request, room, member) => {
  const asked = Number(request.nextUrl.searchParams.get("chat"));
  const limit =
    Number.isInteger(asked) && asked > 0
      ? Math.min(asked, MAX_CHAT)
      : CHAT_PAGE;
  return reply({ data: await room.view(member, limit) });
});

/** POST /api/family/messages {kind, text} */
export const POST = withFamilyRoom(async (request, room, member) => {
  const { kind, text: value } = await readBody(request);
  const text = readText(value, MAX_TEXT_LENGTH);
  if ((kind !== "chat" && kind !== "notice") || !text) {
    return reply({ error: "Write a message first" }, 400);
  }
  switch (await room.post(member.id, kind, text)) {
    case "sent":
      return reply({ message: "sent" }, 201);
    case "unnamed":
      return reply({ error: "Say who you are first" }, 409);
    case "turned_off":
      return reply({ error: "A parent has turned off writing for you" }, 403);
  }
});

/** DELETE /api/family/messages?id=1 */
export const DELETE = withFamilyRoom(async (request, room, member) => {
  const id = Number(request.nextUrl.searchParams.get("id"));
  return Number.isInteger(id) && (await room.remove(member, id))
    ? reply({ message: "removed" })
    : reply({ error: "You can't remove that message" }, 404);
});
