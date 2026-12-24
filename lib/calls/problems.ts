/** Why a call could not go on, in words for the person. */

export type CallProblem =
  "offline" | "unreached" | "lost" | "service" | "media";

export const CALL_PROBLEMS: Record<CallProblem, string> = {
  offline:
    "The family home can't be reached. Check your internet, then try again.",
  unreached:
    "The call didn't open. Your internet is working, so the fault is on our side. Try again in a few minutes.",
  lost: "The connection to the call was lost. Try again.",
  service:
    "The call service isn't answering. The fault is on our side. Try again in a few minutes.",
  media:
    "The sound and pictures can't get through. This network may block calls, so try other Wi-Fi or mobile data.",
};
