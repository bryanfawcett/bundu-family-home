import { conversationRows, dayLabel } from "@/lib/family/conversation";

const now = new Date(2026, 11, 24, 15, 0);
const said = (id: string, author: string, sent: Date) => ({
  id,
  kind: "chat" as const,
  text: id,
  dateCreated: sent.toISOString(),
  author: { id: author, name: author },
});
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute);

it("starts each day with a divider", () => {
  const rows = conversationRows(
    [said("a", "x", at(23, 9)), said("b", "x", at(24, 9))],
    "me",
    now,
  );
  expect(rows.map((row) => (row.type === "day" ? row.label : row.id))).toEqual([
    "Yesterday",
    "a",
    "Today",
    "b",
  ]);
});

it("keeps together what one person says in one go", () => {
  const rows = conversationRows(
    [
      said("a", "me", at(24, 9, 0)),
      said("b", "me", at(24, 9, 4)),
      said("c", "me", at(24, 9, 9)),
      said("d", "x", at(24, 9, 10)),
    ],
    "me",
    now,
  );
  expect(
    rows.flatMap((row) =>
      row.type === "message"
        ? [[row.id, row.mine, row.first, row.last].join(" ")]
        : [],
    ),
  ).toEqual([
    "a true true false",
    "b true false true",
    "c true true true",
    "d false true true",
  ]);
});

it("doesn't join a group across midnight", () => {
  const rows = conversationRows(
    [said("a", "x", at(23, 23, 59)), said("b", "x", at(24, 0, 1))],
    "me",
    now,
  );
  expect(rows[3]).toMatchObject({ id: "b", first: true });
});

it("names older days, with the year once it has changed", () => {
  expect(dayLabel(at(1, 9), now)).toBe("Tuesday 1 December");
  expect(dayLabel(new Date(2025, 11, 31), now)).toBe(
    "Wednesday 31 December 2025",
  );
  expect(dayLabel(new Date(2026, 11, 31), new Date(2027, 0, 1))).toBe(
    "Yesterday",
  );
});
