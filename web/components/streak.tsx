"use client";

import { useEffect, useState } from "react";
import { readLocal } from "@/lib/local";
import { STREAK_KEY, streakCount, touchStreak } from "@/lib/streak";

const SHOWN = "pp-streak-shown";
const MS = 3000;

// Counts the visit and, when the site is opened (once per browser session, not on every page), slides a small streak
// card into the bottom-right corner, just above where "Back to top" appears, for a few seconds.
export default function Streak() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    touchStreak();
    try {
      if (sessionStorage.getItem(SHOWN)) return;
    } catch {}
    // The session flag is set when the card shows, not here, so a repeated effect run (React strict mode) does not suppress it.
    let hide: ReturnType<typeof setTimeout>;
    const show = setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN, "1");
      } catch {}
      setCount(streakCount(readLocal(STREAK_KEY)));
      hide = setTimeout(() => setCount(0), MS);
    }, 0);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  if (!count) return null;
  return (
    <div className="streak-card" role="status" aria-label={`${count}-day reading streak`}>
      <span className="streak-n" aria-hidden="true">
        🔥{count}
      </span>
      <span className="streak-t" aria-hidden="true">
        Day
        <br />
        streak
      </span>
    </div>
  );
}
