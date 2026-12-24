import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";
import { installLinks } from "@/lib/install/links";

/** GET /api/family/install: where a family member installs the app from. */
export const GET = withSignIn(async () => reply({ data: installLinks() }));
