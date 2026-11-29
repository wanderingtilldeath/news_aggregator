"use client";

import { useEffect, useSyncExternalStore } from "react";
import { readLocal, subscribeLocal } from "@/lib/local";
import { STREAK_KEY, streakCount, touchStreak } from "@/lib/streak";

// A flame and the day count at the top of every page, with a small pop when the page opens. Any visit counts
// for the day, so the number is already updated the moment a reader lands.
export default function StreakBadge() {
  const raw = useSyncExternalStore(
    subscribeLocal,
    () => readLocal(STREAK_KEY),
    () => "",
  );

  useEffect(touchStreak, []);

  const count = streakCount(raw);
  if (count < 1) return null;

  return (
    <span className="streak-badge" role="status" title={`${count}-day reading streak. Visit tomorrow to keep it.`}>
      <span aria-hidden="true">🔥</span>
      <b>{count}</b>
      <span className="sr-only">-day reading streak</span>
    </span>
  );
}
