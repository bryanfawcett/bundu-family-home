/** The most a JSON body may hold: many times the longest message. */
const MAX_JSON_BYTES = 64 * 1024;

/** withApiHandler answers 413 to this. */
export class BodyTooLargeError extends Error {}

/** Reads the body, but gives up as soon as it is longer than `maxBytes`. */
export async function readBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > maxBytes) {
      await reader.cancel();
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const body = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    body.set(chunk, at);
    at += chunk.length;
  }
  return body;
}

/** The request's JSON object, or an empty one when it isn't one. */
export async function readBody(
  request: Request,
  maxBytes = MAX_JSON_BYTES,
): Promise<Record<string, unknown>> {
  const text = new TextDecoder().decode(
    await readBytes(request, maxBytes),
  );
  try {
    const body: unknown = JSON.parse(text);
    return body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
