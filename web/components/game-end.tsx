"use client";

import { useEffect, useSyncExternalStore } from "react";
import { markDone, msToNextPuzzle, untilText } from "@/lib/game-done";

// A minute counter that only ticks in the browser (0 on the server, so nothing is baked into the page).
const subscribe = (fn: () => void) => {
  const t = setInterval(fn, 60_000);
  return () => clearInterval(t);
};
const minute = () => Math.floor(Date.now() / 60_000);

// The close of a game: it records that today's puzzle was played and says when the next one comes. There are no
// extra rounds, so this replaces the old "play another" buttons.
export default function GameEnd({ slug, day, lead = "That is today’s game." }: { slug: string; day: string; lead?: string }) {
  useEffect(() => {
    if (day) markDone(slug, day);
  }, [slug, day]);
  const now = useSyncExternalStore(subscribe, () => minute() * 60_000, () => 0);

  return (
    <p className="game-next" role="status">
      <b>{lead}</b> Next game tomorrow{now ? `, in ${untilText(msToNextPuzzle(now))}` : ""}.
    </p>
  );
}
