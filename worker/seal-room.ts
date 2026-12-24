import { DurableObject, type DurableObjectState } from "cloudflare:workers";
import type {
  DeviceKind,
  DeviceName,
  DeviceNews,
  FamilyDevice,
  NewChange,
  SealedChange,
} from "@/lib/family/sealed/protocol";

/** A device's request is good for 84 days. It asks again before that. */
const ASK_AGAIN_MS = 60 * 24 * 60 * 60_000;
/** The most devices one person may have asking at a time. */
const MAX_ASKING = 10;

interface DeviceRow {
  person: string;
  device: string;
  kind: DeviceKind;
  key_package: string;
  welcome: string | null;
}

/**
 * One family's sealed chat, as far as the server is concerned: which devices
 * ask to be let in, and every change to who is in, in one order for everybody.
 * It holds public keys and sealed bytes, and can open nothing. Each family has
 * its own, named by its WorkOS organization. Who may call what is decided in
 * lib/family/sealed/server.ts.
 */
export class SealRoom extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS sealed_group (
        only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
        id TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sealed_change (
        epoch INTEGER PRIMARY KEY,
        bytes TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS device (
        person TEXT NOT NULL,
        device TEXT NOT NULL,
        kind TEXT NOT NULL,
        key_package TEXT NOT NULL,
        welcome TEXT,
        asked_at INTEGER NOT NULL,
        PRIMARY KEY (person, device)
      );
    `);
  }

  private get sql() {
    return this.ctx.storage.sql;
  }

  private group(): string | null {
    const [row] = this.sql
      .exec<{ id: string }>("SELECT id FROM sealed_group")
      .toArray();
    return row?.id ?? null;
  }

  /** `since` is the first change this device hasn't followed. */
  look(me: DeviceName, since: number, isKeeper: boolean): DeviceNews {
    const rows = this.sql
      .exec<DeviceRow>(
        `SELECT person, device, kind, key_package, welcome FROM device
         WHERE welcome IS NOT NULL OR asked_at > ? ORDER BY asked_at`,
        Date.now() - ASK_AGAIN_MS,
      )
      .toArray();
    const mine = rows.find(
      ({ person, device }) => person === me.person && device === me.device,
    );
    return {
      group: this.group(),
      changes: this.sql
        .exec<SealedChange>(
          `SELECT epoch, bytes AS "commit" FROM sealed_change
           WHERE epoch >= ? ORDER BY epoch`,
          since,
        )
        .toArray()
        .map(({ epoch, commit }) => ({ epoch, commit })),
      welcome: mine?.welcome || null,
      asked: !!mine,
      devices: rows
        .filter(({ person }) => isKeeper || person === me.person)
        .map(
          ({ person, device, kind, key_package, welcome }): FamilyDevice => ({
            person,
            device,
            kind,
            keyPackage: welcome === null ? key_package : null,
          }),
        ),
    };
  }

  /** Asks to be let in. Returns false for someone with too many asking. */
  ask(me: DeviceName, kind: DeviceKind, keyPackage: string): boolean {
    const now = Date.now();
    this.sql.exec(
      "DELETE FROM device WHERE welcome IS NULL AND asked_at <= ?",
      now - ASK_AGAIN_MS,
    );
    const [{ asking }] = this.sql
      .exec<{ asking: number }>(
        `SELECT COUNT(*) AS asking FROM device
         WHERE person = ? AND device != ? AND welcome IS NULL`,
        me.person,
        me.device,
      )
      .toArray();
    if (asking >= MAX_ASKING) return false;
    this.sql.exec(
      `INSERT INTO device (person, device, kind, key_package, asked_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (person, device) DO UPDATE
       SET key_package = excluded.key_package, asked_at = excluded.asked_at
       WHERE welcome IS NULL`,
      me.person,
      me.device,
      kind,
      keyPackage,
      now,
    );
    return true;
  }

  /**
   * A parent's device started the family's group, or starts it over in place of
   * `instead`. Returns the group the family has now, which is another one when
   * someone was first.
   */
  start(
    me: DeviceName,
    kind: DeviceKind,
    group: string,
    instead: string | null,
  ): string {
    const current = this.group();
    if (current !== instead || current === group) return current ?? group;
    // One statement at a time: a Durable Object writes them all or none.
    this.sql.exec("DELETE FROM sealed_change WHERE epoch >= ?", 0);
    this.sql.exec("DELETE FROM device WHERE asked_at >= ?", 0);
    this.sql.exec(
      `INSERT INTO sealed_group (only_row, id) VALUES (1, ?)
       ON CONFLICT (only_row) DO UPDATE SET id = excluded.id`,
      group,
    );
    this.sql.exec(
      `INSERT INTO device (person, device, kind, key_package, welcome, asked_at)
       VALUES (?, ?, ?, '', '', ?)`,
      me.person,
      me.device,
      kind,
      Date.now(),
    );
    return group;
  }

  /**
   * Takes a change if it is the next one. A device that got no answer sends the
   * same one again, and is told it was taken.
   */
  change(change: NewChange): boolean {
    if (change.group !== this.group()) return false;
    const [{ next }] = this.sql
      .exec<{ next: number }>(
        "SELECT COALESCE(MAX(epoch) + 1, 0) AS next FROM sealed_change",
      )
      .toArray();
    if (change.epoch !== next) {
      const [taken] = this.sql
        .exec<{ bytes: string }>(
          "SELECT bytes FROM sealed_change WHERE epoch = ?",
          change.epoch,
        )
        .toArray();
      return taken?.bytes === change.commit;
    }
    this.sql.exec(
      "INSERT INTO sealed_change (epoch, bytes) VALUES (?, ?)",
      next,
      change.commit,
    );
    for (const { person, device } of change.added) {
      this.sql.exec(
        "UPDATE device SET welcome = ? WHERE person = ? AND device = ?",
        change.welcome ?? "",
        person,
        device,
      );
    }
    for (const { person, device } of change.removed) {
      this.sql.exec(
        "DELETE FROM device WHERE person = ? AND device = ?",
        person,
        device,
      );
    }
    return true;
  }
}
