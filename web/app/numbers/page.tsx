import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Loading from "@/components/loading";
import { connection } from "next/server";
import { getDigest } from "@/lib/api";
import { keyNumbers, type KeyNumber } from "@/lib/numbers";
import { storyHref } from "@/components/article";
import { cleanTitle, hostName, score } from "@/lib/view";

export const metadata: Metadata = {
  title: "Numbers in the news · Postpaper",
  description: "The figures behind the week's most important stories: money, percentages and counts, each linked to its story.",
};

// A percentage as a bar: 0 to 100 only (a 250% rise is not a share of anything, so it gets no bar).
const share = (figure: string) => {
  const m = /^(\d+(?:\.\d+)?)\s?(?:%|per\s?cent|percent)$/i.exec(figure);
  const v = m ? parseFloat(m[1]) : NaN;
  return v >= 0 && v <= 100 ? v : null;
};

// The figures come from the stories' own text by the same rules the story page uses (lib/numbers.ts), so every number
// here is one a reader can find in the story it links to. It reads the cached digest the front page reads.
async function Body() {
  await connection();
  const body = await getDigest({ days: "7", pageSize: 200, detail: true }).catch(() => null);
  if (!body) return <p className="empty">The stories are not available right now. Please try again in a minute.</p>;

  const rows = body.items
    .filter((it) => it.is_article)
    .sort((a, b) => score(b.importance) - score(a.importance) || Date.parse(b.time) - Date.parse(a.time))
    .map((it) => ({ it, nums: keyNumbers([it.long, ...(it.summary ?? []), it.why].filter(Boolean).join(" ")) }))
    .filter((r): r is { it: (typeof r)["it"]; nums: KeyNumber[] } => r.nums.length > 0)
    .slice(0, 24);
  if (!rows.length) return <p className="empty">No figures stand out yet. Check back after the next edition.</p>;

  return (
    <ul className="numbers">
      {rows.map(({ it, nums }) => (
        <li key={it.id}>
          <Link href={storyHref(it)} className="numbers-title">
            {cleanTitle(it.title || it.url)}
          </Link>
          <span className="numbers-src">{hostName(it.source)}</span>
          <div className="numbers-figs">
            {nums.map((n) => {
              const pct = share(n.figure);
              return (
                <p key={n.figure}>
                  <b>{n.figure}</b> {n.label && <span>{n.label}</span>}
                  {pct !== null && (
                    <span className="numbers-bar" role="img" aria-label={`${pct}% of 100%`}>
                      <i style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </p>
              );
            })}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <main className="page" id="view">
      <h1>Numbers in the news</h1>
      <p className="lead-in">The figures in the week&rsquo;s most important stories, each linked to the story it came from.</p>
      <p className="fine-print">Figures are picked out of the story text by rules, not checked against the original. Open the story, and the source it links to, before you rely on a number.</p>
      <Suspense fallback={<Loading />}>
        <Body />
      </Suspense>
      <p>
        <Link href="/">Back to the news</Link>
      </p>
    </main>
  );
}
