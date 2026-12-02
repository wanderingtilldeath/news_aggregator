// Everything the page shows is determined by the URL (?days=&category=&source=&q=&page=),
// the same query string the Go API and the Worker accept, so links can be shared.

export const DAYS = ["1", "2", "7", "30"] as const;
export const DAY_LABELS: Record<string, string> = { "1": "24h", "2": "2 days", "7": "7 days", "30": "30 days" };
export const DEFAULT_DAYS = "2";
export const PAGE_SIZE = 24;

// Sections in the order a reader expects them; categories a source invents itself
// come after these, and any slug shows as its own name.
const CATEGORY_NAMES: Record<string, string> = { india: "India", world: "World", upsc: "UPSC", editorial: "Editorials", tech: "Tech", ai: "AI", funding: "Funding", other: "Other" };
const CATEGORY_ORDER = Object.keys(CATEGORY_NAMES);
export const catName = (slug: string) => CATEGORY_NAMES[slug] ?? slug;

export function categoriesPresent(slugs: string[]) {
  const present = new Set(slugs);
  return [...CATEGORY_ORDER.filter((c) => present.has(c)), ...[...present].filter((c) => !CATEGORY_NAMES[c]).sort()];
}

// Two editions, each a set of source categories. Keep in step with internal/track.
export const TRACKS: Record<string, { title: string; categories: string[] }> = {
  upsc: { title: "UPSC current affairs", categories: ["india", "world", "upsc", "editorial"] },
  engineering: { title: "Engineering", categories: ["tech", "ai"] },
};
export const TRACK_IDS = Object.keys(TRACKS);

export const trackOf = (category: string) => TRACK_IDS.find((t) => TRACKS[t].categories.includes(category)) ?? "";

// Reading length: "1" shows the headline and why it matters, "7" the long summary, "" the standard card.
export const MODES = ["", "1", "7"] as const;

// score ranks a story for the lead and the top lists: importance first (an unscored story counts as 2).
export const score = (importance?: number) => importance || 2;

export type View = { days: string; category: string; source: string; q: string; page: number; track: string; mode: string; lang: string };

// The languages a story can be read in besides English (the code is what the API takes as ?lang=).
export const LANGS: Record<string, { label: string; speech: string }> = { hi: { label: "हिन्दी", speech: "hi-IN" } };
export const langOf = (v: string | string[] | undefined) => {
  const l = (Array.isArray(v) ? v[0] : v) ?? "";
  return l in LANGS ? l : "";
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// Every distinct query string is a cache key and, on a miss, a trip to the Worker, Render and the database, so the
// values a link can carry are bounded: a search of at most MAX_QUERY characters, at most MAX_PAGE pages deep, and a
// source or category that is a plain slug. Anything else is ignored, as an unknown day or edition already is.
export const MAX_QUERY = 80;
export const MAX_PAGE = 100;
const SOURCE_SLUG = /^[a-z0-9][a-z0-9.-]{0,59}$/;
const CATEGORY_SLUG = /^[a-z0-9-]{1,24}$/;

export function parseView(sp: SearchParams): View {
  const days = first(sp.days);
  const category = first(sp.category).trim().toLowerCase();
  const source = first(sp.source).trim().toLowerCase();
  return {
    days: (DAYS as readonly string[]).includes(days) ? days : DEFAULT_DAYS,
    category: CATEGORY_SLUG.test(category) ? category : "",
    source: SOURCE_SLUG.test(source) ? source : "",
    q: first(sp.q).trim().slice(0, MAX_QUERY).trim(),
    page: Math.min(Math.max(1, parseInt(first(sp.page), 10) || 1), MAX_PAGE),
    track: TRACK_IDS.includes(first(sp.track)) ? first(sp.track) : "",
    mode: first(sp.mode) === "1" || first(sp.mode) === "7" ? first(sp.mode) : "",
    lang: langOf(sp.lang),
  };
}

// hrefFor is the address of a view: the chosen period is kept, the rest comes from over.
export function hrefFor(view: View, over: Partial<View> = {}) {
  // The period, edition and reading length stay; the rest comes from over.
  const s = { days: view.days, category: "", source: "", q: "", page: 1, track: view.track, mode: view.mode, lang: view.lang, ...over };
  const p = new URLSearchParams();
  if (s.days !== DEFAULT_DAYS) p.set("days", s.days);
  if (s.category) p.set("category", s.category);
  if (s.source) p.set("source", s.source);
  if (s.q) p.set("q", s.q);
  if (s.page > 1) p.set("page", String(s.page));
  if (s.track) p.set("track", s.track);
  if (s.mode) p.set("mode", s.mode);
  if (s.lang) p.set("lang", s.lang);
  const str = p.toString();
  return str ? `/?${str}` : "/";
}

// "2026-11" as "November 2026", in India time like the rest of the editions.
export function monthLabel(month: string) {
  const d = new Date(`${month}-01T12:00:00+05:30`);
  return Number.isNaN(d.getTime()) ? month : d.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

export const hostName = (s: string) => s.replace(/^www\./, "");

export function ago(iso: string, now: number) {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

// pageList gives the page numbers to show: first, last, and a window around the
// current page, with null where numbers are skipped.
export function pageList(page: number, pages: number) {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  const out: (number | null)[] = [];
  let last = 0;
  for (let n = 1; n <= pages; n++) {
    if (!keep.has(n)) continue;
    if (n - last > 1) out.push(null);
    out.push(n);
    last = n;
  }
  return out;
}

// tidy fixes text a publisher cut off mid-word, such as a meta description limited to about 160
// characters ("…climate finance over three y"). Text that ends like a sentence is left alone; a
// longer text that does not is cut back to its last whole word and ends with an ellipsis, so a card
// never ends on half a word. Short text without a full stop is a title or a phrase, not a cut.
export function tidy(text: string) {
  const t = text.trim();
  if (t.length < 140 || /[.!?…”"')\]]$/.test(t)) return t;
  const space = t.lastIndexOf(" ");
  if (space < t.length * 0.5) return t + "…";

  return t.slice(0, space).replace(/[,;:\s–—-]+$/, "") + "…";
}

// cleanTitle drops the " | Site name" tail publishers add to page titles ("Story | The Guardian").
// A title that would become very short is left alone.
export function cleanTitle(title: string) {
  const head = title.split(" | ")[0].trim();
  return head.length >= 20 ? head : title;
}

// The kinds of publisher the API reports (see internal/sourcetype), as shown to readers.
export const SOURCE_TYPES: Record<string, string> = {
  official: "Official",
  "think-tank": "Think tank",
  news: "News",
  analysis: "Analysis",
  company: "Company blog",
  project: "Project blog",
};

// What the API's kind label reads as.
export const KINDS: Record<string, string> = { opinion: "Opinion", analysis: "Analysis", explainer: "Explainer" };


// "2 news outlets, 1 official body": who reported an event, by kind of publisher, from the story's
// own type and the types of the other sources that covered it. Empty when nothing is known.
const KIND_NOUNS: Record<string, [string, string]> = {
  official: ["official body", "official bodies"],
  "think-tank": ["think tank", "think tanks"],
  news: ["news outlet", "news outlets"],
  analysis: ["analysis outlet", "analysis outlets"],
  company: ["company blog", "company blogs"],
  project: ["project blog", "project blogs"],
};

export function coverageByKind(types: (string | undefined)[]) {
  const counts = new Map<string, number>();
  for (const t of types) if (t && KIND_NOUNS[t]) counts.set(t, (counts.get(t) ?? 0) + 1);
  const parts = Object.keys(KIND_NOUNS)
    .filter((t) => counts.has(t))
    .map((t) => `${counts.get(t)} ${KIND_NOUNS[t][counts.get(t) === 1 ? 0 : 1]}`);
  return parts.join(", ");
}

// The four exam papers a story can be relevant to, in the order the API's rel array lists them.
export const PAPERS = ["Prelims", "Mains", "Essay", "Ethics"] as const;
export const RELEVANCE_WORDS = ["Not relevant", "Slight", "Clear", "High"];

// The reading time in minutes for an article of this many words (about 220 a minute), or 0 when the length is
// unknown. A short piece still reads as one minute.
export const readMinutes = (words?: number) => (words && words > 0 ? Math.max(1, Math.round(words / 220)) : 0);
