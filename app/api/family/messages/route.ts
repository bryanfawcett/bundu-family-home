import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import {
  CHAT_PAGE,
  MAX_CHAT,
  MAX_TEXT_LENGTH,
  readText,
  type MessageKind,
} from "@/lib/family/messages";
import { looksSealed, MAX_SEALED_LENGTH } from "@/lib/family/sealed/protocol";
import { isSealedFamily } from "@/lib/family/sealed/server";
import { withFamily } from "@/lib/family/session";

const isKind = (value: unknown): value is MessageKind =>
  value === "chat" || value === "notice";

/** GET /api/family/messages?chat=50: the chat's latest messages and the board. */
export const GET = withFamily(async (request, family) => {
  const asked = Number(request.nextUrl.searchParams.get("chat"));
  const limit =
    Number.isInteger(asked) && asked > 0
      ? Math.min(asked, MAX_CHAT)
      : CHAT_PAGE;
  return reply({ data: await family.view(limit) });
});

/** POST /api/family/messages {kind, text} */
export const POST = withFamily(async (request, family) => {
  const { kind, text: value } = await readBody(request);
  const sealed = kind === "chat" && isSealedFamily(family.organizationId);
  const text = readText(value, sealed ? MAX_SEALED_LENGTH : MAX_TEXT_LENGTH);
  if (!isKind(kind) || !text) {
    return reply({ error: "Write a message first" }, 400);
  }
  // An app that doesn't lock its messages must not put a readable one here.
  if (sealed && !looksSealed(text)) {
    return reply({ error: "Update the app first, then write again" }, 400);
  }
  await family.post(kind, text);
  await family.announce();
  return reply({ message: "sent" }, 201);
}, "A parent has turned off writing for you");

/** DELETE /api/family/messages?kind=chat&id=... */
export const DELETE = withFamily(async (request, family) => {
  const { searchParams } = request.nextUrl;
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!isKind(kind) || !id) {
    return reply({ error: "Choose a message first" }, 400);
  }
  await family.remove(kind, id);
  await family.announce();
  return reply({ message: "removed" });
}, "You can't remove that message");
