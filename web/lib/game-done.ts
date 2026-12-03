import { readLocal, writeLocal } from "./local.ts";

// Which games the reader has played today, kept in their browser as "day|slug,slug". Each game has one puzzle a
// day and no extra rounds; this is what lets the hub say so. A stored list from another day counts as empty.
export const DONE_KEY = "pp-games-done";

export const doneToday = (raw: string, day: string): string[] => {
  const [d, list = ""] = raw.split("|");
  return d === day && list ? list.split(",") : [];
};

export function markDone(slug: string, day: string) {
  const done = doneToday(readLocal(DONE_KEY), day);
  if (!done.includes(slug)) writeLocal(DONE_KEY, `${day}|${[...done, slug].join(",")}`);
}

// Milliseconds to the next puzzle: the day key turns over at midnight UTC (5:30 am in India).
export const msToNextPuzzle = (now: number) => 86_400_000 - (now % 86_400_000);

// "5 h 12 min", "42 min".
export function untilText(ms: number): string {
  const mins = Math.max(1, Math.ceil(ms / 60_000));
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
}
