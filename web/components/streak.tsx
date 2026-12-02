"use client";

import { useEffect, useState } from "react";
import { readLocal, writeLocal } from "@/lib/local";

const KEY = "pp-streak";
const SHOWN = "pp-streak-shown";
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Counts the days in a row a reader opened the site, kept in their browser, and flashes the count in a small
// popup for a couple of seconds when the site is opened (once per browser session, not on every page).
export default function Streak() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const [last, saved] = readLocal(KEY).split("|");
    let n = parseInt(saved, 10) || 0;
    if (last !== day(today)) {
      n = last === day(yesterday) ? n + 1 : 1;
      writeLocal(KEY, `${day(today)}|${n}`);
    }
    try {
      if (sessionStorage.getItem(SHOWN)) return;
    } catch {}
    // The session flag is set when the popup shows, not here, so a repeated effect run does not suppress it.
    // Both calls run in timers, so no state is set while the effect itself runs.
    const show = setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN, "1");
      } catch {}
      setCount(n);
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
