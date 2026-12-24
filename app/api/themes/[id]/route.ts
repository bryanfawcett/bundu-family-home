import { withSignIn } from "@/lib/auth/with-sign-in";
import { openThemeBox } from "@/lib/family-themes/server";

/** DELETE /api/themes/<id>: removes a theme and its pictures for good. */
export const DELETE = withSignIn(
  async (
    _request,
    signedIn,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    await openThemeBox(signedIn).remove((await params).id);
    return new Response(null, { status: 204 });
  },
);
