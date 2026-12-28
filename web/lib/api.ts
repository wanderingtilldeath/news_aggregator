import { cacheLife } from "next/cache";
import { safeURL } from "./safe";

export { safeURL };

// Shapes returned by the Go API (internal/store.Item, internal/api digest handlers).
export type Item = {
  id: string;
  url: string;
  title: string;
  description?: string;
  snippet?: string;
  source: string;
  image?: string;
  summary?: string[] | null;
  is_article: boolean;
  time: string;
  category?: string;
  // From the enrichment pass; absent until it has run.
  why?: string;
  tags?: string[];
  importance?: number;
  // The 7-minute summary; only present when the request asked for detail.
  long?: string;
  // source_type is the kind of publisher.
  source_type?: string;
  // "opinion", "analysis" or "explainer" from the URL path; absent for a report.
  kind?: string;
  // How many sources cover the same event (absent when alone). also lists the other sources'
  // stories and comes only with a single story.
  coverage?: number;
  // The id shared by every outlet's story about one event (absent when alone); lists show the event once.
  story?: string;
  // The opening of the article in whole sentences; comes only with a single story.
  lead?: string;
  also?: { id: string; title: string; source: string; source_type?: string; time?: string }[];
  // The people, organisations, places and laws the story is about; comes only with a single story.
  entities?: string[];
  // The article length in words (absent when unknown), for the reading time.
  words?: number;
  // Background, who it affects and what to watch next; comes only with a single story, absent when the enrichment gave none.
  extra?: StoryExtra;
};

export type StoryExtra = { context?: string; impact?: string; next?: { text: string; date?: string } };

// One story with a dated event to watch, for the Week ahead page (GET /ahead).
export type AheadItem = { id: string; title: string; source: string; category: string; date: string; text: string; time: string };
export type Ahead = { from: string; to: string; items: AheadItem[] };

// One line of "Today in history": from Wikipedia's On This Day feed, written by the crawl job (GET /history).
export type History = { date: string; items: { year: number; text: string; url: string }[] };

export type QuizQuestion = { question: string; options: string[]; answer: number; explanation: string; url?: string };
export type Quiz = { day: string; track: string; questions: QuizQuestion[] };

// One flashcard of the deck: id is stable per card (story and position), story the story it came from.
export type DeckCard = { id: string; q: string; a: string; story: string; title: string };

// A month's compilation of one edition: its most important stories by syllabus area.
export type CompItem = { id: string; url: string; title: string; source: string; why?: string; bullets?: string[]; tags?: string[]; importance: number; time: string };
export type CompArea = { name: string; items: CompItem[] };
export type Compilation = { month: string; track: string; areas: CompArea[]; built: string };

// The glossary and the knowledge graph (see internal/summarize/concepts.go and internal/graph).
export type Concept = { term: string; body: string };
export type EntityNode = { name: string; count: number; stories: { id: string; title: string; source: string; why?: string; time: string }[]; related: { name: string; count: number }[] };
export type Graph = { entities: EntityNode[]; links: { a: string; b: string; count: number }[] };

export type Intro = { day: string; track: string; text: string };

// One site Postpaper reads, from the public sources.json the crawl job publishes with the snapshot.
// policy is "restricts" when the site's robots.txt asks AI users to keep out.
export type PublicSource = { host: string; names: string[]; categories: string[]; note: string; policy: "restricts" | "open" };

export type DigestPage = {
  items: Item[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
};

export type SourceCount = { source: string; category: string; count: number };

// The Cloudflare Worker in front of the Go API (or a local crawlerx). It is read on
// the server only, so the browser never calls it and no CORS is needed.
export const API_BASE = (process.env.API_BASE_URL ?? "http://localhost:8080").replace(/\/+$/, "");

// The 1 and 2 day views also list older articles, newest first, so a quiet day or
// weekend never leaves a section empty. Same rule as the old static page.
export const fetchDays = (days: string) => (days === "1" || days === "2" ? "7" : days);

// One cached GET. The key is the path plus query string, so each distinct view is cached on its
// own: fresh for 30 minutes, served stale for up to a day while it refreshes. The data changes
// only when the crawl runs (a few times a day), and every API call costs the free tiers behind it.
// Remote, not plain "use cache": that one lives in one serverless instance's memory, so most requests missed it.
async function getJSON<T>(pathAndQuery: string, nullOn404 = false): Promise<T> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  // Production hides server error text from the page (React error #441), so say
  // what failed in the logs, where the real cause can be read.
  let res: Response;
  try {
    // A Render cold start takes about a minute: give up sooner than that, so a stuck function is not held open.
    res = await fetch(API_BASE + pathAndQuery, { signal: AbortSignal.timeout(30_000) });
  } catch (e) {
    console.error(`API request failed: ${API_BASE}${pathAndQuery} (is API_BASE_URL set?)`, e);
    throw e;
  }
  if (nullOn404 && res.status === 404) return null as T;
  const body = await res.json().catch(() => undefined);
  if (!res.ok) {
    console.error(`API returned ${res.status} for ${API_BASE}${pathAndQuery}`);
    throw new Error(body?.error ?? `API returned ${res.status}`);
  }
  // A 2xx that is not JSON (a proxy or wake-up page) is an error: returning it would cache `{}` for hours.
  if (body === undefined) throw new Error(`API returned a non-JSON answer for ${pathAndQuery}`);
  return body as T;
}

function qs(params: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
}

export function getDigest(params: {
  days: string;
  category?: string;
  source?: string;
  q?: string;
  page?: number;
  pageSize: number;
  // detail adds the 7-minute summaries; day (YYYY-MM-DD) asks for one edition day.
  // Both are answered by the origin, not the Worker snapshot.
  detail?: boolean;
  day?: string;
}) {
  const { pageSize, days, detail, day, ...rest } = params;
  const extra = { detail: detail ? "1" : undefined, day };
  return getJSON<DigestPage>(`/digest?${qs({ ...rest, ...extra, days: day ? undefined : fetchDays(days), page_size: pageSize })}`);
}

const STORY_ID = /^[A-Za-z0-9_-]{1,128}$/;

// One story by id (the story page); null when it is gone (pages are kept about 60 days).
export function getStory(id: string) {
  // The Worker accepts only ids of this shape; a made-up one would otherwise cost a trip to the origin (and a cache entry).
  if (!STORY_ID.test(id)) return Promise.resolve(null);
  return getJSON<Item | null>(`/story/${encodeURIComponent(id)}`, true);
}

// The stories with a dated event in the next two weeks; the Worker answers it from a published file.
export function getAhead() {
  return getJSON<Ahead>("/ahead");
}

// Today in history, or null when the crawl job could not fetch it.
export function getHistory() {
  return getJSON<History | null>("/history", true);
}

// The quiz of a track for an edition day, or the latest when day is omitted; null when none exists.
export function getQuiz(track: string, day?: string) {
  return getJSON<Quiz | null>(`/quiz?${qs({ track, day })}`, true);
}

// The "Today in 60 seconds" paragraph of a track, or the latest; null when none was written yet.
export function getIntro(track: string, day?: string) {
  return getJSON<Intro | null>(`/intro?${qs({ track, day })}`, true);
}

export type ProStatus = { active: boolean; until: string };

// What a reader receives, for the manage page. null for a link that is not valid, "error" when the API cannot be
// reached. The address comes back masked.
export type SubscriptionInfo = { email: string; status: "pending" | "active" | "unsubscribed"; mode: string; topics: string[]; frequency: "daily" | "weekly" };

export async function getSubscription(token: string): Promise<SubscriptionInfo | null | "error"> {
  try {
    const res = await fetch(`${API_BASE}/subscription?token=${encodeURIComponent(token)}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) return "error";
    return (await res.json()) as SubscriptionInfo;
  } catch {
    return "error";
  }
}

// The news side of the admin dashboard (GET /admin/content).
export type ContentData = {
  daily: { day: string; articles: number }[];
  waiting: { summary: number; image: number; enrichment: number; detail: number };
  latest_article: string;
  categories: { category: string; count: number }[];
  sources: { source: string; category: string; count: number }[];
  crawls: { id: number; seed: string; category: string; created_at: string; total: number; done: boolean; pending: number; failed: number; blocked: number }[];
  storage: { db_bytes: number; limit_bytes: number; percent: number; warn: boolean; tables: { name: string; bytes: number }[] };
  source_health: { source: string; host: string; last_run: string; last_outcome: "ok" | "empty" | "failed" | "timeout"; last_ok: string; runs: number; articles: number; recent_articles: number; failed: number; silent: boolean }[];
};

// One page of the admin's subscriber list (GET /admin/subscribers); it carries no token.
export type SubscriberList = {
  subscribers: { id: number; email: string; status: "pending" | "active" | "unsubscribed"; mode: string; topics: string[]; source: string; created: string; confirmed: string }[];
  total: number;
  page: number;
  page_size: number;
};

// GET /admin/pro: members (never a token), payments that matched no plan, and the latest admin actions.
export type ProList = {
  members: { email: string; until: string; active: boolean; username: string; payments: number }[];
  total: number;
  page: number;
  page_size: number;
  unmatched: { payment_id: string; email: string; rupees: string; at: string }[];
  audit: { at: string; actor: string; action: string; target: string; detail: string }[];
};

// The audience numbers of GET /analytics (counts only, never an address).
export type Analytics = {
  subscribers: { pending: number; active: number; unsubscribed: number; confirm_rate: number };
  modes: Record<string, number>;
  topics: { topic: string; count: number }[];
  daily: { day: string; signups: number; confirmed: number; unsubscribed: number; sent: number }[];
  sources: { source: string; signups: number; confirmed: number; confirm_rate: number }[];
};

// A Pro member's link: null when it is not valid, "error" when the API could not be asked. It is
// not cached, because a payment can make a member active at any moment.
export async function getProStatus(token: string): Promise<ProStatus | null | "error"> {
  try {
    const res = await fetch(`${API_BASE}/pro?token=${encodeURIComponent(token)}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) return "error";
    return (await res.json()) as ProStatus;
  } catch {
    return "error";
  }
}

// The flashcard deck (the last two weeks of Prelims cards, most important stories first); null when
// the API could not be reached.
export async function getCards() {
  const body = await getJSON<{ cards: DeckCard[] }>("/cards?days=14&limit=200").catch(() => null);
  return body?.cards ?? null;
}

// The glossary and the knowledge graph; empty (or null) when none yet or the API is
// unreachable, so a page shows its empty message instead of failing.
export async function getConcepts() {
  const body = await getJSON<{ concepts: Concept[] }>("/concepts").catch(() => null);
  return body?.concepts ?? [];
}

export function getGraph() {
  return getJSON<Graph>("/entities?days=14&limit=150").catch(() => null);
}

// The months that have a compilation, newest first (empty when none yet or the API is unreachable).
export async function getMonths() {
  const body = await getJSON<{ months: string[] }>("/months").catch(() => null);
  return body?.months ?? [];
}

// One month of one edition; null when there is none.
export function getMonth(month: string, track: string) {
  return getJSON<Compilation | null>(`/month?${qs({ month, track })}`, true).catch(() => null);
}

// The sites Postpaper reads; an empty list when the file is not published yet.
export async function getPublicSources() {
  const body = await getJSON<{ sources: PublicSource[] }>("/sources.json").catch(() => null);
  return body?.sources ?? [];
}

export async function getSources(days: string, q: string) {
  const body = await getJSON<{ sources: SourceCount[] }>(`/digest/sources?${qs({ days: fetchDays(days), q })}`);
  return body.sources;
}

export const imageSrc = (it: Item) => safeURL(it.image, API_BASE + "/");

// Whether a story's picture can really be served. The API names an image for any page that had one, but the proxy
// refuses some of them ("not a supported image", a blocked site), and the card then shows only the site tile. The
// main story must have a picture, so the front page asks before choosing it. A definite refusal is false; a timeout
// or network error gives the picture the benefit of the doubt (a Render cold start must not hide good pictures).
async function imageWorks(src: string): Promise<boolean> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(10_000) });
    void res.body?.cancel();
    return res.ok && (res.headers.get("content-type") ?? "").startsWith("image/");
  } catch {
    return true;
  }
}

// firstWithImage returns the first story (in the order given) whose picture loads, looking at the first few that
// name one, or undefined when none does.
export async function firstWithImage<T extends Item>(items: T[], tries = 6): Promise<T | undefined> {
  const named = items.filter((i) => imageSrc(i)).slice(0, tries);
  const ok = await Promise.all(named.map((i) => imageWorks(imageSrc(i)!)));
  return named.find((_, n) => ok[n]);
}
