import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { isMessageId } from "@/lib/family/messages";
import { withFamily } from "@/lib/family/session";

/** POST /api/family/seen {messageId}: the newest one on their screen. */
export const POST = withFamily(async (request, family) => {
  const { messageId } = await readBody(request);
  if (!isMessageId(messageId)) {
    return reply({ error: "Choose a message first" }, 400);
  }
  await family.seen(messageId);
  return reply({ message: "saved" });
});
