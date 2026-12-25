import type { SqlStorage } from "cloudflare:workers";
import {
  CHANNELS,
  isQuiet,
  noticeFor,
  type FamilyEvent,
  type Notice,
  type NotificationKind,
  type PushDevice,
} from "@/lib/family/notifications";
import { logger } from "@/lib/utils/logger";

const EXPO = "https://exp.host/--/api/v2/push";
/** Expo takes at most this many at once. */
const BATCH = 100;
/** Expo knows by then whether Apple or Google took a notification. */
export const RECEIPTS_AFTER_MS = 15 * 60_000;
/** Expo forgets after a day what became of a notification. */
const RECEIPTS_FOR_MS = 24 * 60 * 60_000;
/** A lively chat makes a sound at most this often on each phone. */
const SOUND_EVERY_MS = 2 * 60_000;
/** Someone whose connection drops and comes back doesn't call again. */
const CALL_EVERY_MS = 5 * 60_000;
/** The app renews itself whenever it opens. One that never does is gone. */
const FORGET_AFTER_MS = 60 * 24 * 60 * 60_000;
const MAX_DEVICES_EACH = 10;
const CALL_TTL_SECONDS = 5 * 60;
const MESSAGE_TTL_SECONDS = 24 * 60 * 60;

interface DeviceRow {
  token: string;
  person_id: string;
  kinds: string;
  quiet_from: number;
  quiet_to: number;
  time_zone: string;
  sounded_at: number;
}

interface Ticket {
  status: "ok" | "error";
  id?: string;
  details?: { error?: string };
}

/** What Expo passes on for one phone. */
function pushMessage(token: string, notice: Notice, isSilent: boolean) {
  const { title, body, opens, kind } = notice;
  const isCall = kind === "calls";
  return {
    to: token,
    title,
    body,
    data: { opens },
    channelId: isSilent ? CHANNELS.quiet : CHANNELS[notice.channel],
    ...(!isSilent && { sound: "default" }),
    // Nothing here is worth breaking through a school's or a night's Focus.
    interruptionLevel: isSilent ? "passive" : "active",
    priority: isSilent ? "normal" : "high",
    ttl: isCall ? CALL_TTL_SECONDS : MESSAGE_TTL_SECONDS,
    // A newer one takes the place of the last, so a long chat isn't a long list.
    collapseId: opens,
    tag: opens,
  };
}

async function askExpo<T>(path: string, body: object): Promise<T> {
  const response = await fetch(`${EXPO}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Expo answered ${response.status}`);
  return ((await response.json()) as { data: T }).data;
}

/**
 * One family's phones and tablets, and what each wants to hear of. It is told
 * who did something and never what they wrote, so it works the same for a chat
 * the server can't read.
 */
export class PushDevices {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS push_device (
        token TEXT PRIMARY KEY,
        person_id TEXT NOT NULL,
        kinds TEXT NOT NULL,
        quiet_from INTEGER NOT NULL,
        quiet_to INTEGER NOT NULL,
        time_zone TEXT NOT NULL,
        saved_at INTEGER NOT NULL,
        sounded_at INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS push_receipt (
        id TEXT PRIMARY KEY,
        token TEXT NOT NULL,
        sent_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS last_call (
        only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
        told_at INTEGER NOT NULL
      );
    `);
  }

  /** A phone has one person: whoever signed in on it last. */
  save(personId: string, device: PushDevice) {
    const { token, kinds, quiet, timeZone } = device;
    this.sql.exec(
      `INSERT INTO push_device
         (token, person_id, kinds, quiet_from, quiet_to, time_zone, saved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (token) DO UPDATE SET
         person_id = excluded.person_id,
         kinds = excluded.kinds,
         quiet_from = excluded.quiet_from,
         quiet_to = excluded.quiet_to,
         time_zone = excluded.time_zone,
         saved_at = excluded.saved_at`,
      token,
      personId,
      kinds.join(","),
      quiet?.from ?? -1,
      quiet?.to ?? -1,
      timeZone,
      Date.now(),
    );
    this.sql.exec(
      `DELETE FROM push_device WHERE person_id = ? AND token NOT IN (
         SELECT token FROM push_device WHERE person_id = ?
         ORDER BY saved_at DESC LIMIT ?)`,
      personId,
      personId,
      MAX_DEVICES_EACH,
    );
  }

  remove(token: string) {
    this.sql.exec("DELETE FROM push_device WHERE token = ?", token);
  }

  /** Nobody who has left the family hears any more of it. */
  keepOnly(personIds: string[]) {
    const people = this.sql
      .exec<{
        person_id: string;
      }>("SELECT DISTINCT person_id FROM push_device")
      .toArray();
    for (const { person_id } of people) {
      if (!personIds.includes(person_id)) {
        this.sql.exec("DELETE FROM push_device WHERE person_id = ?", person_id);
      }
    }
  }

  /**
   * Tells every phone that wants to know, but none of whoever did it, nor of
   * anyone who blocked them. Resolves to whether there are receipts to fetch.
   */
  async tell(event: FamilyEvent, by: { id: string; name: string }) {
    const now = Date.now();
    if (event.type === "call" && !this.isNewCall(now)) return false;
    this.sql.exec(
      "DELETE FROM push_device WHERE saved_at < ?",
      now - FORGET_AFTER_MS,
    );
    const devices = this.sql
      .exec<DeviceRow>(
        `SELECT * FROM push_device WHERE person_id <> ?
           AND person_id NOT IN (SELECT by_id FROM block WHERE person_id = ?)`,
        by.id,
        by.id,
      )
      .toArray();
    const messages = devices.flatMap((device) => {
      const kinds = device.kinds.split(",") as NotificationKind[];
      const notice = noticeFor(event, by.name, device.person_id, kinds);
      if (!notice) return [];
      const quiet =
        device.quiet_from < 0
          ? null
          : { from: device.quiet_from, to: device.quiet_to };
      const isNight = isQuiet({ quiet, timeZone: device.time_zone }, now);
      // A call is over by the morning.
      if (isNight && notice.kind === "calls") return [];
      const isSilent =
        isNight ||
        (notice.kind === "messages" &&
          now - device.sounded_at < SOUND_EVERY_MS);
      if (!isSilent) {
        this.sql.exec(
          "UPDATE push_device SET sounded_at = ? WHERE token = ?",
          now,
          device.token,
        );
      }
      return [pushMessage(device.token, notice, isSilent)];
    });
    for (let at = 0; at < messages.length; at += BATCH) {
      await this.send(messages.slice(at, at + BATCH), now);
    }
    return messages.length > 0;
  }

  private isNewCall(now: number): boolean {
    const [last] = this.sql
      .exec<{ told_at: number }>("SELECT told_at FROM last_call")
      .toArray();
    if (last && now - last.told_at < CALL_EVERY_MS) return false;
    this.sql.exec(
      `INSERT INTO last_call (only_row, told_at) VALUES (1, ?)
       ON CONFLICT (only_row) DO UPDATE SET told_at = excluded.told_at`,
      now,
    );
    return true;
  }

  private async send(messages: ReturnType<typeof pushMessage>[], now: number) {
    const tickets = await askExpo<Ticket[]>("send", messages);
    tickets.forEach(({ id, details }, index) => {
      const token = messages[index].to;
      if (id) {
        this.sql.exec(
          "INSERT OR IGNORE INTO push_receipt (id, token, sent_at) VALUES (?, ?, ?)",
          id,
          token,
          now,
        );
      } else this.failed(token, details?.error);
    });
  }

  private failed(token: string, error = "unknown") {
    // The app was removed from that phone, or its owner said no to it.
    if (error === "DeviceNotRegistered") this.remove(token);
    else logger.error(`A notification didn't arrive: ${error}`);
  }

  /** Asks what became of the last ones. Resolves to whether some are left. */
  async readReceipts(): Promise<boolean> {
    const now = Date.now();
    this.sql.exec(
      "DELETE FROM push_receipt WHERE sent_at < ?",
      now - RECEIPTS_FOR_MS,
    );
    const due = this.sql
      .exec<{ id: string; token: string }>(
        "SELECT id, token FROM push_receipt WHERE sent_at <= ? LIMIT 300",
        now - RECEIPTS_AFTER_MS,
      )
      .toArray();
    if (due.length > 0) {
      const receipts = await askExpo<Record<string, Ticket>>("getReceipts", {
        ids: due.map(({ id }) => id),
      });
      for (const { id, token } of due) {
        const receipt = receipts[id];
        if (!receipt) continue;
        if (receipt.status === "error") {
          this.failed(token, receipt.details?.error);
        }
        this.sql.exec("DELETE FROM push_receipt WHERE id = ?", id);
      }
    }
    return (
      this.sql.exec("SELECT 1 FROM push_receipt LIMIT 1").toArray().length > 0
    );
  }
}
