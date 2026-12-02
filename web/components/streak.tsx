"use client";

import { useEffect, useState } from "react";
import { readLocal } from "@/lib/local";
import { STREAK_KEY, streakCount, touchStreak } from "@/lib/streak";

const SHOWN = "pp-streak-shown";

// Counts the visit and flashes the days-in-a-row count in a small popup for a couple of seconds when the site is
// opened (once per browser session, not on every page).
export default function Streak() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    touchStreak();
    try {
      if (sessionStorage.getItem(SHOWN)) return;
    } catch {}
    // The session flag is set when the popup shows, not here, so a repeated effect run does not suppress it.
    // Both calls run in timers, so no state is set while the effect itself runs.
    const show = setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN, "1");
      } catch {}
      setCount(streakCount(readLocal(STREAK_KEY)));
    }, 0);
    const hide = setTimeout(() => setCount(0), 2500);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  if (count < 1) return null;
  return (
    <p className="streak-pop" role="status">
      <b>{count}-day reading streak</b>
    </p>
  );
}
