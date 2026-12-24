import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import {
  isMessageId,
  MAX_REACTION_LENGTH,
  readText,
} from "@/lib/family/messages";
import { withFamily } from "@/lib/family/session";

const WRITING_OFF = "A parent has turned off writing for you";
const CHOOSE = { error: "Choose a message first" };

/** PUT /api/family/reactions {messageId, key}: in place of an earlier one. */
export const PUT = withFamily(async (request, family) => {
  const { messageId, key: value } = await readBody(request);
  const key = readText(value, MAX_REACTION_LENGTH);
  if (!isMessageId(messageId) || !key) return reply(CHOOSE, 400);
  await family.react(messageId, key);
  await family.announce();
  return reply({ message: "saved" });
}, WRITING_OFF);

/** DELETE /api/family/reactions?messageId=...: takes theirs back. */
export const DELETE = withFamily(async (request, family) => {
  const messageId = request.nextUrl.searchParams.get("messageId");
  if (!isMessageId(messageId)) return reply(CHOOSE, 400);
  await family.react(messageId, null);
  await family.announce();
  return reply({ message: "removed" });
}, WRITING_OFF);
