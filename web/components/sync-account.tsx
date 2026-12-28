"use client";

import { useEffect, useSyncExternalStore } from "react";
import { needsSync, syncAccount } from "@/lib/account-sync";
import { readLocal, subscribeLocal } from "@/lib/local";
import { ACCOUNT_KEY } from "@/lib/notebook";

// Renders nothing. For a logged-in reader it syncs bookmarks, flashcard progress, the streak and missed quiz
// questions with the account: on load, a couple of seconds after any of them changes, and when the tab regains focus.
const FOCUS_PULL_MS = 5 * 60_000;

export default function SyncAccount() {
  const user = useSyncExternalStore(subscribeLocal, () => readLocal(ACCOUNT_KEY), () => "");

  useEffect(() => {
    if (!user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    const now = () => {
      last = Date.now();
      void syncAccount(user);
    };
    const later = () => {
      clearTimeout(timer);
      if (needsSync(user)) timer = setTimeout(now, 2000);
    };
    // Every focus used to call the API (and the database): pull another device's changes at most every few minutes,
    // but send this device's own changes at once.
    const onFocus = () => {
      if (needsSync(user) || Date.now() - last > FOCUS_PULL_MS) now();
    };

    now();
    const off = subscribeLocal(later);
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(timer);
      off();
      window.removeEventListener("focus", onFocus);
    };
  }, [user]);

  return null;
}
