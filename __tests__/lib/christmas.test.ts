import {
  countdownText,
  isSeason,
  questsFor,
  rankFor,
  seasonOf,
} from "@/lib/christmas";
import { questKey, seasonScore } from "@/lib/stores/quest-store";

it.each([
  ["2026-12-23", "2 sleeps to Christmas"],
  ["2026-12-24", "1 sleep to Christmas"],
  ["2026-12-25", "It's Christmas Day!"],
  ["2026-12-26", "364 sleeps to Christmas"],
])("counts down on %s", (day, text) => {
  expect(countdownText(day)).toBe(text);
});

it("runs from 1 December to 6 January as one season", () => {
  expect(isSeason("2026-11-30")).toBe(false);
  expect(isSeason("2026-12-01")).toBe(true);
  expect(isSeason("2027-01-06")).toBe(true);
  expect(isSeason("2027-01-07")).toBe(false);
  expect(seasonOf("2027-01-06")).toBe(2026);
});

it("gives three different quests a day, the same on every device", () => {
  const ids = questsFor("2026-12-25").map((quest) => quest.id);
  expect(new Set(ids).size).toBe(3);
  expect(questsFor("2026-12-25").map((quest) => quest.id)).toEqual(ids);
  expect(questsFor("2026-12-26").map((quest) => quest.id)).not.toEqual(ids);
});

it("adds up this season only", () => {
  const [quest] = questsFor("2026-12-25");
  const done = [
    questKey("2025-12-25", quest.id),
    questKey("2026-12-25", quest.id),
  ];
  expect(seasonScore(done, "2027-01-02")).toEqual({
    finished: 1,
    stars: quest.stars,
  });
});

it("climbs from Seed to Baobab", () => {
  expect(rankFor(0)).toEqual({ name: "Seed", next: "Sapling", starsToNext: 6 });
  expect(rankFor(99)).toEqual({ name: "Baobab", next: null, starsToNext: 0 });
});
