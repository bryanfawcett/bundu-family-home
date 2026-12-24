import { forgetLocalCopy } from "@/lib/family/local-copy";

const FAMILY_KEY = "bundu-family-id";

/**
 * The display keeps its settings in browser storage. When a device moves to a
 * different family, wipe them so nothing of the last family is left behind.
 */
export function rememberFamily(familyId: string) {
  try {
    const previous = localStorage.getItem(FAMILY_KEY);
    if (previous && previous !== familyId) {
      localStorage.clear();
      void forgetLocalCopy();
    }
    localStorage.setItem(FAMILY_KEY, familyId);
  } catch {
    // Storage is blocked, so there is nothing to carry over either.
  }
}
