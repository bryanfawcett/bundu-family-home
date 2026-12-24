import { env } from "cloudflare:workers";
import type { SignedIn } from "@/lib/auth/with-sign-in";

/** The signed-in family's own themes. */
export const openThemeBox = ({ session }: SignedIn) =>
  env.THEME_BOX.getByName(session.organizationId);
