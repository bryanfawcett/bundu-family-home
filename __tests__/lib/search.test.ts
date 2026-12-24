import type { FamilyRoomView } from "@/lib/family/messages";
import { search } from "@/lib/search";

const author = { id: "1", name: "Rudo" };
const message = (id: string, text: string, more = {}) => ({
  id,
  text,
  author,
  dateCreated: "2026-12-24T10:00:00Z",
  ...more,
});
const room = {
  circle: [author, { id: "2", name: "Chipó" }],
  chat: [
    message("a", "Bring the drum please"),
    message("b", "The drum is in the car"),
    message("c", "drum", { seal: "locked" }),
  ],
  notices: [message("d", "Lunch at Gogo's on Friday")],
} as unknown as FamilyRoomView;

const found = (typed: string) =>
  search(typed, room).map(({ title, found }) => [
    title,
    ...found.map(({ id }) => id),
  ]);

it("finds messages with every word, newest first, and no locked ones", () => {
  expect(found("drum")).toEqual([["Chat", "b", "a"]]);
  expect(found("  DRUM please ")).toEqual([["Chat", "a"]]);
  expect(found("drum friday")).toEqual([]);
});

it("finds people without their accents, and notices", () => {
  expect(found("chipo")).toEqual([["People", "2"]]);
  expect(found("gogo")).toEqual([["Board", "d"]]);
});

it("finds settings, themes and guides by words people use", () => {
  const [settings] = search("fingerprint");
  expect(settings.found[0].href).toBe("/profile#passkeys");
  expect(search("african christmas")[0].title).toBe("Themes");
  expect(search("screen saver").map(({ title }) => title)).toEqual([
    "Settings",
    "Guides",
  ]);
});

it("finds nothing before anything is typed", () => {
  expect(search("  ", room)).toEqual([]);
});
