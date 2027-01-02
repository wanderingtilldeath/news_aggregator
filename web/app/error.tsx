"use client";

import { useEffect } from "react";

// A tab opened before a deploy still holds the old build's action ids; the new server does not know them.
const STALE = /Server Action .* was not found/;

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  const stale = STALE.test(error.message);
  useEffect(() => {
    if (!stale) return;
    // Reload once per tab so a real failure cannot loop.
    try {
      if (sessionStorage.getItem("stale-reload")) return;
      sessionStorage.setItem("stale-reload", "1");
    } catch {}
    window.location.reload();
  }, [stale]);
  return (
    <main className="empty" id="view">
      <p>{stale ? "The site was just updated." : `Could not load the news: ${error.message}`}</p>
      <button type="button" onClick={stale ? () => window.location.reload() : reset}>
        {stale ? "Reload" : "Try again"}
      </button>
    </main>
  );
}
