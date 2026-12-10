"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { readLocal } from "@/lib/local";
import { STREAK_KEY, streakCount, touchStreak } from "@/lib/streak";

const SHOWN = "pp-streak-shown";
const MS = 2500;

// Counts the visit and flashes the days-in-a-row count for a couple of seconds when the site is opened (once per
// browser session, not on every page). It is a small tab sitting on the masthead's top rule, in the empty band above
// it, so it covers no text at any screen width.
export default function Streak() {
  const [shown, setShown] = useState<{ count: number; bar: Element } | null>(null);

  useEffect(() => {
    touchStreak();
    try {
      if (sessionStorage.getItem(SHOWN)) return;
    } catch {}
    const bar = document.querySelector(".mast-row");
    if (!bar) return;
    // The session flag is set when the pill shows, not here, so a repeated effect run (React strict mode) does not suppress it.
    let hide: ReturnType<typeof setTimeout>;
    const show = setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN, "1");
      } catch {}
      setShown({ count: streakCount(readLocal(STREAK_KEY)), bar });
      hide = setTimeout(() => setShown(null), MS);
    }, 0);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  if (!shown) return null;
  return createPortal(
    <div className="streak-pop" role="status">
      🔥 {shown.count}-day reading streak
    </div>,
    shown.bar,
  );
}
