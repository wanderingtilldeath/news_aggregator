"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { readLocal, subscribeLocal, writeLocal } from "@/lib/local";
import { SEEN_KEY, STREAK_KEY, streakCount, todayKey, touchStreak } from "@/lib/streak";

// A flame and the day count at the top of every page, with a small pop when the page opens. Any visit counts
// for the day, so the number is already updated the moment a reader lands. On the first visit of each day a
// popover drops from the flame with the count of days in a row. It is marked as seen at once (a reload or
// another page the same day does not show it again) and closes by itself after a few seconds or with the close
// button. It is not fixed to the screen, so it never sits over the page.
export default function StreakBadge() {
  const raw = useSyncExternalStore(
    subscribeLocal,
    () => readLocal(STREAK_KEY),
    () => "",
  );
  const [popup, setPopup] = useState(false);

  useEffect(() => {
    touchStreak();
    if (readLocal(SEEN_KEY) !== todayKey()) {
      writeLocal(SEEN_KEY, todayKey());
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the storage is only readable in the browser, after the first paint
      setPopup(true);
    }
  }, []);

  useEffect(() => {
    if (!popup) return;
    const timer = setTimeout(() => setPopup(false), 8000);
    return () => clearTimeout(timer);
  }, [popup]);

  const count = streakCount(raw);
  if (count < 1) return null;

  return (
    <span className="streak-wrap">
      <span className="streak-badge" role="status" title={`${count}-day reading streak. Visit tomorrow to keep it.`}>
        <span aria-hidden="true">🔥</span>
        <b>{count}</b>
        <span className="sr-only">-day reading streak</span>
      </span>
      {popup && (
        <div className="streak-pop" role="status">
          <span className="streak-pop-flame" aria-hidden="true">
            🔥
          </span>
          <div>
            <b>{count === 1 ? "Streak started!" : `${count}-day streak!`}</b>
            <p>{count === 1 ? "You read Postpaper today." : `You have read Postpaper ${count} days in a row.`} Come back tomorrow to keep it going.</p>
          </div>
          <button type="button" aria-label="Close" onClick={() => setPopup(false)}>
            ×
          </button>
        </div>
      )}
    </span>
  );
}
