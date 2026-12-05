// A story several outlets cover comes back from the API as one item per outlet, all with the same `story` id (the
// grouping step in internal/group). A list shows the event once: the item that ranks best stands for the group, the
// others are folded into it (its `coverage` says how many outlets there are).

type Grouped = { id: string; story?: string; importance?: number; time: string };

const better = (a: Grouped, b: Grouped) => (a.importance || 2) - (b.importance || 2) || Date.parse(a.time) - Date.parse(b.time);

// oneEach keeps, for every group, the item with the highest importance (an unscored one counts as 2, like score() in
// view.ts), the newest among equals, and drops the other members. Items with no group stay. The order of what is
// kept is the order of the input, so a list sorted by time stays sorted by time.
export function oneEach<T extends Grouped>(items: T[]): T[] {
  const best = new Map<string, T>();
  for (const it of items) {
    if (!it.story) continue;
    const cur = best.get(it.story);
    if (!cur || better(it, cur) > 0) best.set(it.story, it);
  }

  return items.filter((it) => !it.story || best.get(it.story) === it);
}

// sameStory reports whether two items are about the same event.
export const sameStory = (a: Grouped, b: Grouped) => Boolean(a.story) && a.story === b.story;

// Titles that are not news: book and fiction reviews, excerpts, podcasts, photo galleries. They stay out of "More in".
const NOT_NEWS = /\b(book excerpt|excerpt:|reviews?:|book review|podcast|newsletter|crossword|photos?:|in pictures)(?!\w)/i;
const STOP = new Set(["with", "after", "from", "that", "this", "have", "into", "over", "amid", "says", "will", "new", "about", "as", "its", "their", "than", "more", "what", "when", "were", "been"]);
const words = (t: string) => (t.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []).filter((w) => !STOP.has(w));

type Rankable = Grouped & { title: string; tags?: string[] };

// related picks the stories most like this one from a section's candidates: shared topic tags and shared headline
// words first (the first tag is a broad syllabus area, so it counts less), then importance and recency. A story
// that is not news is left out. A section with nothing alike still fills the list, by importance.
export function related<T extends Rankable>(it: Rankable, pool: T[], n: number): T[] {
  const tags = new Set(it.tags ?? []);
  const first = (it.tags ?? [])[0];
  const mine = new Set(words(it.title));
  const score = (x: T) =>
    (x.tags ?? []).reduce((s, t) => s + (tags.has(t) ? (t === first ? 1 : 3) : 0), 0) + words(x.title).filter((w) => mine.has(w)).length * 2;
  return oneEach(pool.filter((x) => x.id !== it.id && !sameStory(x, it) && !NOT_NEWS.test(x.title)))
    .map((x) => ({ x, s: score(x) }))
    .sort((a, b) => b.s - a.s || better(b.x, a.x))
    .slice(0, n)
    .map((r) => r.x);
}
