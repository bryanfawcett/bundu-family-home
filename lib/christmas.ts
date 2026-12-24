/** Dates, quests and ranks for the Christmas game. Pure, so it is easy to test. */

import { differenceInCalendarDays } from "date-fns";

export interface Quest {
  id: string;
  title: string;
  stars: number;
}

/** One ornament hangs on the baobab per finished quest, up to this many. */
export const ORNAMENT_SLOTS = 24;
export const QUESTS_PER_DAY = 3;

const QUESTS: Quest[] = [
  { id: "call-elder", title: "Call a grandparent and say hello", stars: 3 },
  { id: "tell-story", title: "Tell a folktale after supper", stars: 3 },
  { id: "play-tsoro", title: "Play a round of tsoro or nhodo", stars: 2 },
  {
    id: "shared-plate",
    title: "Take a plate of food to a neighbour",
    stars: 3,
  },
  { id: "cook-together", title: "Cook one dish together", stars: 2 },
  { id: "play-song", title: "Pick a song and get everyone dancing", stars: 2 },
  { id: "family-photo", title: "Take a photo with everyone in it", stars: 2 },
  {
    id: "water-plants",
    title: "Water the garden before the sun is high",
    stars: 1,
  },
  { id: "learn-word", title: "Learn a new word in Shona or Ndebele", stars: 1 },
  { id: "thank-someone", title: "Thank someone for one exact thing", stars: 1 },
  {
    id: "make-ornament",
    title: "Make an ornament from beads or wire",
    stars: 2,
  },
  { id: "wash-up", title: "Do the washing up without being asked", stars: 1 },
  { id: "give-away", title: "Find one good thing to give away", stars: 2 },
  { id: "eat-outside", title: "Eat one meal outside", stars: 1 },
  { id: "old-photo", title: "Find an old photo and tell its story", stars: 2 },
];

const RANKS = [
  { name: "Seed", from: 0 },
  { name: "Sapling", from: 6 },
  { name: "Msasa", from: 14 },
  { name: "Flamboyant", from: 26 },
  { name: "Baobab", from: 40 },
] as const;

/** Parse a local "yyyy-MM-dd" key as local midnight, not UTC. */
export function parseDay(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/**
 * The Christmas a day counts towards. The season runs on to 6 January, so the
 * first week of a year still belongs to the Christmas just past.
 */
export function seasonOf(day: string): number {
  const date = parseDay(day);
  const inTail = date.getMonth() === 0 && date.getDate() <= 6;
  return inTail ? date.getFullYear() - 1 : date.getFullYear();
}

/** Quests run from 1 December to 6 January. */
export function isSeason(day: string): boolean {
  const date = parseDay(day);
  return (
    date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6)
  );
}

export function sleepsToChristmas(day: string): number {
  const date = parseDay(day);
  let christmas = new Date(date.getFullYear(), 11, 25);
  if (date > christmas) christmas = new Date(date.getFullYear() + 1, 11, 25);
  return differenceInCalendarDays(christmas, date);
}

export function countdownText(day: string): string {
  const sleeps = sleepsToChristmas(day);
  if (sleeps === 0) return "It's Christmas Day!";
  return sleeps === 1
    ? "1 sleep to Christmas"
    : `${sleeps} sleeps to Christmas`;
}

/** The same quests on every device for a given day, without a server. */
export function questsFor(day: string): Quest[] {
  const dayNumber = differenceInCalendarDays(
    parseDay(day),
    new Date(2020, 0, 1),
  );
  return Array.from(
    { length: QUESTS_PER_DAY },
    (_, i) => QUESTS[(dayNumber * QUESTS_PER_DAY + i) % QUESTS.length],
  );
}

export function rankFor(stars: number) {
  const index = RANKS.findLastIndex((rank) => stars >= rank.from);
  const rank = RANKS[index];
  const next = RANKS[index + 1];
  return {
    name: rank.name,
    next: next?.name ?? null,
    starsToNext: next ? next.from - stars : 0,
    progress: next ? (stars - rank.from) / (next.from - rank.from) : 1,
  };
}

export function questById(id: string): Quest | undefined {
  return QUESTS.find((quest) => quest.id === id);
}
