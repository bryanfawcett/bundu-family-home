import assert from "node:assert/strict";
import { test } from "node:test";
import { invitation, latestMessages, messageNote, seats } from "./family.ts";

const message = (id: string, dateCreated: string, kind = "chat" as const) => ({
  id,
  kind,
  text: id,
  dateCreated,
  author: { id: "1", name: "Tariro" },
});

test("puts the chat and the board together, newest first", () => {
  const room = {
    me: { joined: true, isWaiting: false },
    circle: [],
    chat: [
      message("old", "2026-12-24T08:00:00Z"),
      message("new", "2026-12-24T10:00:00Z"),
    ],
    notices: [message("between", "2026-12-24T09:00:00Z")],
  };
  assert.deepEqual(
    latestMessages(room).map(({ id }) => id),
    ["new", "between", "old"],
  );
});

test("says when a message came, and that a notice is on the board", () => {
  // No time zone, so it is this device's own time.
  const chat = message("a", "2026-12-24T15:05:00");
  assert.equal(messageNote(chat, "12h"), "Thu 3:05 PM");
  assert.equal(messageNote(chat, "24h"), "Thu 15:05");
  assert.equal(
    messageNote({ ...chat, kind: "notice" }, "24h"),
    "on the board, Thu 15:05",
  );
});

test("seats the family around the fire, up to ten", () => {
  const people = Array.from({ length: 12 }, (_, i) => ({
    id: String(i),
    name: "éna",
  }));
  assert.equal(seats(people).length, 10);
  assert.equal(seats(people)[0].initial, "É");
  const [first, second] = seats(people.slice(0, 2));
  assert.ok(first.y < 0.5 && second.y > 0.5);
});

test("tells each person what to do when there is nothing to read", () => {
  assert.match(invitation({ joined: false, isWaiting: false }), /to join/);
  assert.match(invitation({ joined: false, isWaiting: true }), /Ask a parent/);
  assert.match(invitation({ joined: true, isWaiting: false }), /to start/);
});
