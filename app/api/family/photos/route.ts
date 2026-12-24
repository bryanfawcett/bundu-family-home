import { readBytes } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import {
  isMessageId,
  MAX_PHOTO_BYTES,
  MAX_TEXT_LENGTH,
  readText,
} from "@/lib/family/messages";
import { withFamily } from "@/lib/family/session";

/** The words that come with it, and what marks one part from the next. */
const ROOM_FOR_THE_REST = 64 * 1024;

const NOT_A_PICTURE = { error: "That isn't a picture this app can send" };

/** GET /api/family/photos?id=...: the picture itself. */
export const GET = withFamily(async (request, family) => {
  const found = await family.photo(
    request.nextUrl.searchParams.get("id") ?? "",
  );
  if (!found) return reply({ error: "That photo isn't there any more" }, 404);
  const headers = {
    // This device may keep it, but asks each time whether it still may show it.
    "Cache-Control": "private, no-cache",
    ETag: found.httpEtag,
  };
  if (request.headers.get("If-None-Match") === found.httpEtag) {
    await found.body.cancel();
    return new Response(null, { status: 304, headers });
  }
  return new Response(found.body, {
    headers: {
      ...headers,
      "Content-Type": "image/jpeg",
      // It is a picture and nothing else, whatever a browser makes of it.
      "X-Content-Type-Options": "nosniff",
    },
  });
}, "That photo isn't yours to see");

/** POST /api/family/photos, a form with photo, text? and replyTo? */
export const POST = withFamily(async (request, family) => {
  const body = await readBytes(request, MAX_PHOTO_BYTES + ROOM_FOR_THE_REST);
  const form = await new Response(body as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": request.headers.get("Content-Type") ?? "" },
  })
    .formData()
    .catch(() => null);
  const photo = form?.get("photo");
  if (!form || !(photo instanceof Blob)) return reply(NOT_A_PICTURE, 400);
  if (photo.size > MAX_PHOTO_BYTES) {
    return reply({ error: "That photo is too big to send" }, 413);
  }
  const text = form.get("text");
  if (typeof text === "string" && text.trim().length > MAX_TEXT_LENGTH) {
    return reply({ error: "Use fewer words" }, 400);
  }
  const replyTo = form.get("replyTo") ?? undefined;
  if (replyTo !== undefined && !isMessageId(replyTo)) {
    return reply({ error: "Choose a message first" }, 400);
  }
  const sent = await family.sendPhoto(
    new Uint8Array(await photo.arrayBuffer()),
    readText(text, MAX_TEXT_LENGTH),
    replyTo,
  );
  if (!sent) return reply(NOT_A_PICTURE, 400);
  await family.announce();
  return reply({ message: "sent" }, 201);
}, "Ask a parent to let you send photos");
