import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import {
  CHAT_PAGE,
  MAX_CHAT,
  MAX_TEXT_LENGTH,
  isKind,
  isMessageId,
  readText,
} from "@/lib/family/messages";
import { withFamily } from "@/lib/family/session";

/** GET /api/family/messages?chat=50: the chat's latest messages and the board. */
export const GET = withFamily(async (request, family) => {
  const asked = Number(request.nextUrl.searchParams.get("chat"));
  const limit =
    Number.isInteger(asked) && asked > 0
      ? Math.min(asked, MAX_CHAT)
      : CHAT_PAGE;
  return reply({ data: await family.view(limit) });
});

/** POST /api/family/messages {kind, text, replyTo?} */
export const POST = withFamily(async (request, family) => {
  const { kind, text: value, replyTo } = await readBody(request);
  const text = readText(value, MAX_TEXT_LENGTH);
  if (!isKind(kind) || !text) {
    return reply({ error: "Write a message first" }, 400);
  }
  if (replyTo !== undefined && !isMessageId(replyTo)) {
    return reply({ error: "Choose a message first" }, 400);
  }
  await family.post(kind, text, replyTo);
  await family.announce();
  return reply({ message: "sent" }, 201);
}, "A parent has turned off writing for you");

/** DELETE /api/family/messages?kind=chat&id=... */
export const DELETE = withFamily(async (request, family) => {
  const { searchParams } = request.nextUrl;
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!isKind(kind) || !isMessageId(id)) {
    return reply({ error: "Choose a message first" }, 400);
  }
  await family.remove(kind, id);
  await family.announce();
  return reply({ message: "removed" });
}, "You can't remove that message");
