import { Platform } from "react-native";
import InCallManager from "react-native-incall-manager";
import { mediaDevices, registerGlobals } from "react-native-webrtc";
import type { CallDevice } from "../../../lib/calls/client";
import { CALL_SOCKET_PATH } from "../../../lib/calls/protocol";
import { SignedOutError } from "../apple/api";
import { SAMPLE } from "../apple/sample";
import { HOME_ORIGIN } from "../home";
import { report } from "../monitoring";
import { checkSignedIn } from "./api";
import { openLiveSocket } from "./live-socket";
import { openSampleCall } from "./sample-call";

/** The camera, microphone and connection of a phone, for lib/calls/client.ts. */

// The call code is the website's, and looks for these where a browser has them.
registerGlobals();

const SOCKET_URL = HOME_ORIGIN.replace(/^http/, "ws") + CALL_SOCKET_PATH;

/** As on the website. More would only cost data and battery. */
const MEDIA = {
  audio: true,
  video: { facingMode: "user", width: 640, height: 360, frameRate: 24 },
};

/** Turns the camera off for good. Stopping alone keeps its memory in use. */
export function stop(media: MediaStream) {
  for (const track of media.getTracks()) track.stop();
  (media as MediaStream & { release: () => void }).release();
}

/** Asks for both the first time. Null when the person said no to either. */
export async function openCamera(): Promise<MediaStream | null> {
  // The library's own types leave out parts that are only in a browser.
  const media = await mediaDevices.getUserMedia(MEDIA).catch((error) => {
    if (error?.name === "SecurityError") return null;
    throw error;
  });
  const stream = media as unknown as MediaStream | null;
  if (!stream || stream.getTracks().length === 2) return stream;
  stop(stream);
  return null;
}

/**
 * Plays on the loudspeaker, or on headphones when some are plugged in, and
 * keeps the screen on. The end of a call lets the screen sleep, so whoever
 * always keeps it on needs that said again.
 */
export function startSound(keepScreenOn: boolean) {
  InCallManager.start({ media: "video" });
  return () => {
    InCallManager.stop();
    if (keepScreenOn) InCallManager.setKeepScreenOn(true);
  };
}

export function callDevice(onSignedOut: () => void): CallDevice {
  return {
    async checkSignIn() {
      try {
        await checkSignedIn();
        return "signed-in";
      } catch (error) {
        if (!(error instanceof SignedOutError)) return "unreachable";
        onSignedOut();
        return "signed-out";
      }
    },
    openSocket() {
      if (SAMPLE) return openSampleCall();
      if (Platform.OS === "ios") return openLiveSocket(SOCKET_URL, HOME_ORIGIN);
      // The site only answers its own pages, which a browser vouches for.
      // @ts-expect-error React Native's types leave out these options.
      return new WebSocket(SOCKET_URL, null, {
        headers: { origin: HOME_ORIGIN },
      }) as WebSocket;
    },
    // The call tries again by itself, and says so when that doesn't help.
    onInterrupted: (error) => console.warn("The call was interrupted", error),
    onGaveUp: report,
  };
}
