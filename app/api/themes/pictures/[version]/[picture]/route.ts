import { withSignIn } from "@/lib/auth/with-sign-in";
import { openThemeBox } from "@/lib/family-themes/server";

/** One picture of an uploaded theme. A new upload gets a new address. */
export const GET = withSignIn(
  async (
    _request,
    signedIn,
    { params }: { params: Promise<{ version: string; picture: string }> },
  ) => {
    const { version, picture } = await params;
    const found = await openThemeBox(signedIn).picture(version, picture);
    if (!found) {
      return new Response(null, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }
    return new Response(found.bytes as Uint8Array<ArrayBuffer>, {
      headers: {
        "Content-Type": found.type,
        // This device may keep it. Nothing in between may.
        "Cache-Control": "private, max-age=31536000, immutable",
        // It is a picture and nothing else, whatever a browser makes of it.
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
);
