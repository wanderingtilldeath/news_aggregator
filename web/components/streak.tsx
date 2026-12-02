"use client";

import { useEffect } from "react";
import { readLocal } from "@/lib/local";
import { showToast } from "@/lib/toast";
import { STREAK_KEY, streakCount, touchStreak } from "@/lib/streak";

const SHOWN = "pp-streak-shown";

// Counts the visit and flashes the days-in-a-row count in a bottom toast for a couple of seconds when the site is
// opened (once per browser session, not on every page). Renders nothing itself.
export default function Streak() {
  useEffect(() => {
    touchStreak();
    try {
      if (sessionStorage.getItem(SHOWN)) return;
    } catch {}
    // The session flag is set when the toast shows, not here, so a repeated effect run (React strict mode) does not suppress it.
    const show = setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN, "1");
      } catch {}
      showToast({ message: `🔥 ${streakCount(readLocal(STREAK_KEY))}-day reading streak`, ms: 2500 });
    }, 0);
    return () => clearTimeout(show);
  }, []);

  return null;
}
