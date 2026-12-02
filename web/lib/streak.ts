import { readLocal, writeLocal } from "@/lib/local";

export const STREAK_KEY = "pp-streak";
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// The key that remembers the day the daily streak popup was last shown.
export const SEEN_KEY = "pp-streak-seen";
export const todayKey = () => day(new Date());

// Counts today as a visit, kept in the reader's browser as "date|count": the streak grows by one when the last
// visit was yesterday and starts again at 1 after a gap. Calling it twice in a day changes nothing.
export function touchStreak() {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const [last, count] = readLocal(STREAK_KEY).split("|");
  if (last === day(today)) return;
  writeLocal(STREAK_KEY, `${day(today)}|${last === day(yesterday) ? (parseInt(count, 10) || 0) + 1 : 1}`);
}

export const streakCount = (raw: string) => parseInt(raw.split("|")[1], 10) || 0;
