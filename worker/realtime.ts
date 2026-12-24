/**
 * Cloudflare Realtime carries the pictures and sound. Only the Worker talks to
 * its API, because its secret opens every call.
 * https://developers.cloudflare.com/realtime/sfu/
 */

export interface RealtimeEnv {
  REALTIME_APP_ID?: string;
  REALTIME_APP_SECRET?: string;
  /** Optional: lets a call through networks that block direct video. */
  REALTIME_TURN_KEY_ID?: string;
  REALTIME_TURN_KEY_SECRET?: string;
}

const API = "https://rtc.live.cloudflare.com/v1";
const TIMEOUT_MS = 10_000;

interface TrackResult {
  mid?: string;
  sessionId?: string;
  trackName?: string;
  errorCode?: string;
}

interface TracksResponse {
  sessionDescription?: { type: "offer" | "answer"; sdp: string };
  tracks?: TrackResult[];
}

export interface RemoteTrack {
  sessionId: string;
  trackName: string;
  rid?: string;
}

export class Realtime {
  constructor(private readonly env: RealtimeEnv) {}

  get configured() {
    return Boolean(this.env.REALTIME_APP_ID && this.env.REALTIME_APP_SECRET);
  }

  private async call<T>(
    path: string,
    secret: string | undefined,
    method: "POST" | "PUT",
    body?: unknown,
  ): Promise<T> {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secret}`,
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Realtime ${method} returned ${response.status}`);
    }
    const result = (await response.json()) as T & { errorCode?: string };
    if (result.errorCode) throw new Error(`Realtime: ${result.errorCode}`);
    return result;
  }

  private app<T>(path: string, method: "POST" | "PUT", body?: unknown) {
    return this.call<T>(
      `/apps/${this.env.REALTIME_APP_ID}${path}`,
      this.env.REALTIME_APP_SECRET,
      method,
      body,
    );
  }

  async newSession(): Promise<string> {
    const { sessionId } = await this.app<{ sessionId: string }>(
      "/sessions/new",
      "POST",
    );
    return sessionId;
  }

  /** Sends one device's camera and microphone. Returns the SFU's answer. */
  async publish(
    sessionId: string,
    sdp: string,
    tracks: { mid: string; trackName: string }[],
  ): Promise<string> {
    const result = await this.app<TracksResponse>(
      `/sessions/${sessionId}/tracks/new`,
      "POST",
      {
        sessionDescription: { type: "offer", sdp },
        tracks: tracks.map((track) => ({ location: "local", ...track })),
      },
    );
    if (
      !result.sessionDescription ||
      result.tracks?.some((track) => track.errorCode)
    ) {
      throw new Error("Realtime did not accept a camera or microphone");
    }
    return result.sessionDescription.sdp;
  }

  /** Asks for other people's tracks. Leaves out any that aren't there yet. */
  async pull(sessionId: string, tracks: RemoteTrack[]) {
    const result = await this.app<TracksResponse>(
      `/sessions/${sessionId}/tracks/new`,
      "POST",
      {
        tracks: tracks.map(({ rid, ...track }) => ({
          location: "remote",
          ...track,
          ...(rid && {
            simulcast: {
              preferredRid: rid,
              // Falls back to the smaller picture on a slow connection.
              priorityOrdering: "asciibetical",
              ridNotAvailable: "asciibetical",
            },
          }),
        })),
      },
    );
    return {
      sdp: result.sessionDescription?.sdp,
      tracks: (result.tracks ?? []).filter(
        (track): track is Required<Omit<TrackResult, "errorCode">> =>
          Boolean(track.mid && track.sessionId && !track.errorCode),
      ),
    };
  }

  async answer(sessionId: string, sdp: string) {
    await this.app(`/sessions/${sessionId}/renegotiate`, "PUT", {
      sessionDescription: { type: "answer", sdp },
    });
  }

  async resize(sessionId: string, mids: string[], rid: string) {
    await this.app(`/sessions/${sessionId}/tracks/update`, "PUT", {
      tracks: mids.map((mid) => ({ mid, simulcast: { preferredRid: rid } })),
    });
  }

  async close(sessionId: string, mids: string[]) {
    await this.app(`/sessions/${sessionId}/tracks/close`, "PUT", {
      tracks: mids.map((mid) => ({ mid })),
      force: true,
    });
  }

  async iceServers(ttlSeconds: number): Promise<RTCIceServer[]> {
    const { REALTIME_TURN_KEY_ID: id, REALTIME_TURN_KEY_SECRET: secret } =
      this.env;
    if (!id || !secret) return [{ urls: "stun:stun.cloudflare.com:3478" }];
    const { iceServers } = await this.call<{ iceServers: RTCIceServer[] }>(
      `/turn/keys/${id}/credentials/generate-ice-servers`,
      secret,
      "POST",
      { ttl: ttlSeconds },
    );
    return iceServers;
  }
}
