import { logger } from "@/lib/utils/logger";
import { NoProfileError, readOwnName } from "./campfire";

export const WELCOME_PATH = "/welcome";

/** Whether to ask someone for their name on the way in. */
export async function needsName(accessToken: string): Promise<boolean> {
  try {
    return (await readOwnName(accessToken)) === null;
  } catch (error) {
    // Never in the way of signing in: they are asked before they write.
    if (!(error instanceof NoProfileError)) {
      logger.error("Could not read someone's name", error);
    }
    return false;
  }
}
