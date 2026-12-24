import type { SealStatus } from "../../../lib/family/sealed/chat";

/** Why this device can't read the locked chat yet, as on the website. */
export function whyLocked(seal: SealStatus | undefined): {
  words: string;
  /** For a parent to compare. */
  code?: string;
  /** Only the person here can start this again. */
  isOut?: boolean;
} {
  if (!seal) {
    return {
      words: "The locked chat can't be opened on this device right now.",
    };
  }
  if (seal.isOut) {
    return {
      words: "A parent took this device out of the locked chat.",
      isOut: true,
    };
  }
  if (!seal.isStarted || !seal.code) {
    return {
      words:
        "The chat is locked. It opens once a parent opens Family on their own phone, tablet or computer.",
    };
  }
  return {
    words:
      "The chat is locked, and this device needs a parent to let it in. Show them this code. They find it under People, at the top of Family.",
    code: seal.code,
  };
}
