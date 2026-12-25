import { env, type SqlStorage } from "cloudflare:workers";
import { DELETION, deletionDays } from "@/lib/family/deletion";
import { logger } from "@/lib/utils/logger";

const FROM = "family@bundu.org";
/** Our own mailbox. cloudflare.config.ts lets this app write to no other. */
const TO = "hello@nyuchi.com";
const HOUR_MS = 60 * 60_000;
const WEEK_MS = 7 * 24 * HOUR_MS;
/** The first email, and a reminder each week while there is time left. */
const EMAILS = 5;

interface Row {
  user_id: string;
  asked_at: number;
  cancelled: number;
  emails: number;
  /** 0 when there is nothing more to say. */
  email_at: number;
}

export interface Deletion {
  userId: string;
  askedAt: string;
}

/**
 * Who in one family asked us to delete their account. A person deletes it, not
 * this app, because the account is shared with other Mukoko apps. So we are
 * told by email, again each week, and also when someone changes their mind.
 */
export class Deletions {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS deletion (
        user_id TEXT PRIMARY KEY,
        asked_at INTEGER NOT NULL,
        cancelled INTEGER NOT NULL DEFAULT 0,
        emails INTEGER NOT NULL DEFAULT 0,
        email_at INTEGER NOT NULL
      );
    `);
  }

  /** Asking twice changes nothing. */
  ask(userId: string) {
    const now = Date.now();
    this.sql.exec(
      `INSERT INTO deletion (user_id, asked_at, email_at) VALUES (?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE
       SET asked_at = excluded.asked_at, email_at = excluded.email_at,
         cancelled = 0, emails = 0
       WHERE cancelled = 1`,
      userId,
      now,
      now,
    );
  }

  /** Kept until we have been told, so that nobody deletes it after all. */
  cancel(userId: string) {
    this.sql.exec(
      "UPDATE deletion SET cancelled = 1, email_at = ? WHERE user_id = ? AND cancelled = 0",
      Date.now(),
      userId,
    );
  }

  list(): Deletion[] {
    return this.sql
      .exec<Row>("SELECT * FROM deletion WHERE cancelled = 0 ORDER BY asked_at")
      .toArray()
      .map(({ user_id, asked_at }) => ({
        userId: user_id,
        askedAt: new Date(asked_at).toISOString(),
      }));
  }

  /** When the next email has to go. */
  nextEmailAt(): number | null {
    const [next] = this.sql
      .exec<{ at: number | null }>(
        "SELECT min(email_at) AS at FROM deletion WHERE email_at > 0",
      )
      .toArray();
    return next?.at ?? null;
  }

  /** Sends what is due. One that doesn't go is tried again in an hour. */
  async sendEmails(nameOf: (userId: string) => string, family: string) {
    const now = Date.now();
    const due = this.sql
      .exec<Row>(
        "SELECT * FROM deletion WHERE email_at > 0 AND email_at <= ?",
        now,
      )
      .toArray();
    for (const row of due) {
      let next = 0;
      let sent = row.emails;
      try {
        await env.EMAIL.send({
          from: { email: FROM, name: "Bundu Family" },
          to: TO,
          ...emailFor(row, nameOf(row.user_id), family),
        });
        sent += 1;
        if (sent < EMAILS) next = row.asked_at + sent * WEEK_MS;
      } catch (error) {
        logger.error("Could not send word of an account to delete", error);
        next = now + HOUR_MS;
      }
      // They may have changed their mind while it was being sent.
      const same = [row.user_id, row.asked_at, row.cancelled];
      const which = "WHERE user_id = ? AND asked_at = ? AND cancelled = ?";
      if (row.cancelled && sent > row.emails) {
        this.sql.exec(`DELETE FROM deletion ${which}`, ...same);
      } else {
        this.sql.exec(
          `UPDATE deletion SET emails = ?, email_at = ? ${which}`,
          sent,
          next,
          ...same,
        );
      }
    }
  }
}

function emailFor(row: Row, name: string, family: string) {
  const { asked, doneBy } = deletionDays(new Date(row.asked_at).toISOString());
  const who = `Name: ${name}
Sign-in account: ${row.user_id}
Family's organization: ${family}`;
  if (row.cancelled) {
    return {
      subject: "Don't delete this account: they changed their mind",
      text: `${name} asked on ${asked} to have their account deleted, and has now cancelled that in the app. Leave the account as it is.\n\n${who}`,
    };
  }
  const isFirst = row.emails === 0;
  return {
    subject: isFirst
      ? `Delete an account by ${doneBy}`
      : `Reminder: delete an account by ${doneBy}`,
    text: `${name} asked in the Bundu Family app on ${asked} to have their account deleted. The app told them that we do it by ${doneBy}. If it is already done, there is nothing more to do.

${who}

${DELETION.whole}

What the app says we delete:
${DELETION.goes.map((line) => `- ${line}`).join("\n")}

They can still change their mind in the app. You then get another email, so look for one before you delete anything.`,
  };
}
