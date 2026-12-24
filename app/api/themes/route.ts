import { BodyTooLargeError, readBytes } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";
import { readThemeZip } from "@/lib/family-themes/read-zip";
import { openThemeBox } from "@/lib/family-themes/server";
import { LIMITS } from "@/lib/family-themes/theme";

/** GET /api/themes: the themes this family has uploaded. */
export const GET = withSignIn(async (_request, signedIn) =>
  reply({ themes: await openThemeBox(signedIn).list() }),
);

/** POST /api/themes: the zip itself is the body. */
export const POST = withSignIn(async (request, signedIn) => {
  const box = openThemeBox(signedIn);

  let zip: Uint8Array;
  try {
    zip = await readBytes(request, LIMITS.zipBytes);
  } catch (error) {
    if (!(error instanceof BodyTooLargeError)) throw error;
    const most = LIMITS.zipBytes / 1024 / 1024;
    return reply(
      { problems: [`The zip is too big. The most is ${most} MB.`] },
      413,
    );
  }
  const result = readThemeZip(zip);
  if (!result.ok) return reply({ problems: result.problems }, 422);

  const kept = await box.save(result.theme, result.pictures);
  if (!kept) {
    return reply(
      {
        problems: [
          `Your family already has ${LIMITS.themes} themes, which is the most. Remove one first.`,
        ],
      },
      409,
    );
  }
  return reply({ ...kept, unused: result.unused }, 201);
});
