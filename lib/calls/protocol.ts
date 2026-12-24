/** What a phone, iPad or TV and the call room say to each other. */

export const CALL_PATH = "/calls";
export const TV_CALL_PATH = "/calls/tv";
/** Where a device opens its connection to the family's call. */
export const CALL_SOCKET_PATH = "/api/family/call";
/** Says who is on the call, without joining it. */
export const ON_CALL_PATH = "/api/family/on-call";

/** More faces than this would be too small to see, on a TV or a phone. */
export const MAX_PEOPLE = 12;
export const MAX_SCREENS = 12;
export const MAX_NAME_LENGTH = 30;

/** `person` has a microphone, and a camera when they want. `screen` is a TV that only shows. */
export type CallRole = "person" | "screen";

export interface CallPerson {
  id: string;
  name: string;
  micOn: boolean;
  cameraOn: boolean;
  /** They have reached the call, so their sound and any picture can be asked for. */
  live: boolean;
}

export interface CallRoster {
  people: CallPerson[];
  /** TVs showing the call. Everyone is told, so nobody is watched unseen. */
  screens: number;
}

/** What ON_CALL_PATH answers. Empty when there is no call. */
export interface OnCall {
  names: string[];
}

/** Large pictures when few people are on, small ones when there are many. */
export type PictureSize = "large" | "small";

export interface PulledTrack {
  mid: string;
  personId: string;
}

export type ClientMessage =
  | { type: "join"; role: "screen" }
  | { type: "join"; role: "person"; name: string; cameraOn: boolean }
  | { type: "publish"; sdp: string; audioMid: string; videoMid: string }
  | { type: "published" }
  | { type: "state"; micOn: boolean; cameraOn: boolean }
  | { type: "watch"; personIds: string[]; size: PictureSize }
  | { type: "answer"; sdp: string }
  | { type: "size"; size: PictureSize };

export type RoomMessage =
  | { type: "joined"; id: string; iceServers: RTCIceServer[] }
  | { type: "roster"; roster: CallRoster }
  | { type: "publish-answer"; sdp: string }
  | { type: "watch-offer"; sdp: string; tracks: PulledTrack[] }
  | { type: "watch-done" }
  | { type: "refused"; reason: "full" | "unavailable" | "ended" };

export function pictureSize(people: number, role: CallRole): PictureSize {
  return people <= (role === "screen" ? 6 : 3) ? "large" : "small";
}

/** Columns that keep every picture as big as possible on this shape of screen. */
export function gridColumns(count: number, width: number, height: number) {
  let best = 1;
  let bestWidth = 0;
  for (let columns = 1; columns <= Math.max(count, 1); columns += 1) {
    const rows = Math.ceil(Math.max(count, 1) / columns);
    // A picture is 16:9, limited by whichever of its two sides runs out first.
    const tile = Math.min(width / columns, (height / rows) * (16 / 9));
    if (tile > bestWidth) {
      best = columns;
      bestWidth = tile;
    }
  }
  return best;
}
