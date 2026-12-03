import type { Metadata } from "next";
import Link from "next/link";
import GameHub from "@/components/game-hub";

export const metadata: Metadata = { title: "Games · Postpaper", description: "A new puzzle every day: Wordle, a headline with a word missing, Spelling Bee, Word ladder, a country from its outline, and who is in the news." };

export default function Page() {
  return (
    <main className="page" id="view">
      <h1>Games</h1>
      <p className="lead-in">A new puzzle every day, the same for everyone. You get one go at each game a day, so make it count. Your game scores stay in your browser.</p>
      <GameHub />
      <p>
        <Link href="/">Back to the news</Link>
      </p>
    </main>
  );
}
