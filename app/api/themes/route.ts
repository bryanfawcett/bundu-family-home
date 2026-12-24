import { readThemeZip } from "@/lib/family-themes/read-zip";
import { answer, openThemeBox, signInFirst } from "@/lib/family-themes/server";
import { LIMITS } from "@/lib/family-themes/theme";

/** GET /api/themes: the themes this family has uploaded. */
export async function GET() {
  const box = await openThemeBox();
  if (!box) return signInFirst();
  return answer({ themes: await box.list() });
}

/** Reads the body, but gives up as soon as it is longer than a zip may be. */
async function readBody(request: Request): Promise<Uint8Array | null> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > LIMITS.zipBytes) {
      await reader.cancel();
      return null;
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

/** POST /api/themes: the zip itself is the body. */
export async function POST(request: Request) {
  const box = await openThemeBox();
  if (!box) return signInFirst();

  const zip = await readBody(request);
  if (!zip) {
    const most = LIMITS.zipBytes / 1024 / 1024;
    return answer(
      { problems: [`The zip is too big. The most is ${most} MB.`] },
      413,
    );
  }
  const result = readThemeZip(zip);
  if (!result.ok) return answer({ problems: result.problems }, 422);

  const kept = await box.save(result.theme, result.pictures);
  if (!kept) {
    return answer(
      {
        problems: [
          `Your family already has ${LIMITS.themes} themes, which is the most. Remove one first.`,
        ],
      },
      409,
    );
  }
  return answer({ ...kept, unused: result.unused }, 201);
}
