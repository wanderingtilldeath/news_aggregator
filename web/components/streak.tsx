"use client";

import { useEffect, useSyncExternalStore } from "react";
import { readLocal, subscribeLocal } from "@/lib/local";
import { STREAK_KEY, streakCount, touchStreak } from "@/lib/streak";

// The closing line of the edition: the days in a row the reader has visited, kept in their browser. It shows
// from the second day on. The badge in the masthead (streak-badge.tsx) shows it from the first.
export default function Streak() {
  const raw = useSyncExternalStore(
    subscribeLocal,
    () => readLocal(STREAK_KEY),
    () => "",
  );

  useEffect(touchStreak, []);

  const count = streakCount(raw);
  if (count < 2) return null;

  return (
    <p className="streak" role="status">
      <b>{count}-day reading streak.</b> Come back tomorrow to keep it.
    </p>
  );
}
