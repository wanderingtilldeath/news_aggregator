"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { GAMES } from "@/lib/game-list";
import { DONE_KEY, doneToday } from "@/lib/game-done";
import { readLocal, subscribeLocal } from "@/lib/local";
import { dayKey } from "@/lib/wordle";

const noop = () => () => {};

// The list of games with a mark on the ones played today. Each game is one puzzle a day with no extra rounds, so
// when every game is done the page says to come back tomorrow.
export default function GameHub() {
  const day = useSyncExternalStore(noop, () => dayKey(new Date()), () => "");
  const raw = useSyncExternalStore(subscribeLocal, () => readLocal(DONE_KEY), () => "");
  const done = day ? doneToday(raw, day) : [];
  const all = done.length >= GAMES.length;

  return (
    <>
      {all && (
        <p className="game-next" role="status">
          <b>You have played all of today&rsquo;s games.</b> Next games tomorrow.
        </p>
      )}
      <ul className="game-grid">
        {GAMES.map((g) => {
          const played = done.includes(g.href.replace("/games/", ""));
          return (
            <li key={g.href} className={played ? "played" : undefined}>
              <Link href={g.href}>
                <h2>{g.name}</h2>
                <p>{g.text}</p>
                <span className="game-play">
                  {played ? (
                    "Played today ✓"
                  ) : (
                    <>
                      Play <span aria-hidden="true">→</span>
                    </>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
