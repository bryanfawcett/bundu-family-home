import type { CallDevice } from "./client";
import { CALL_SOCKET_PATH } from "./protocol";
import { logger } from "@/lib/utils/logger";

export const browser: CallDevice = {
  async checkSignIn() {
    const response = await fetch("/api/family/signed-in", {
      cache: "no-store",
    });
    if (response.status === 401) {
      const from = encodeURIComponent(window.location.pathname);
      window.location.replace(`/sign-in?from=${from}`);
      return "signed-out";
    }
    return response.ok ? "signed-in" : "unreachable";
  },
  openSocket() {
    const url = new URL(CALL_SOCKET_PATH, window.location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return new WebSocket(url);
  },
  onInterrupted: (error) => logger.error("The call was interrupted", error),
  onGaveUp: (message) => logger.error(message),
};
