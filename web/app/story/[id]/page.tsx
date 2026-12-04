import Decoded from "@/components/decoded";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import Loading from "@/components/loading";
import { Importance, Signals, SiteTile, fullText, storyHref } from "@/components/article";
import ReadAloud from "@/components/read-aloud";
import BookmarkButton from "@/components/bookmark-button";
import ReadProgress from "@/components/read-progress";
import ReadingControls from "@/components/reading-controls";
import SaveNote from "@/components/save-note";
import Banner from "@/components/hero";
import FitColumns from "@/components/fit-columns";
import Share from "@/components/share";
import { getConcepts, getDigest, getStory, imageSrc, safeURL, type Item } from "@/lib/api";
import { SITE_URL } from "@/lib/site";
import { conceptId, mentioned } from "@/lib/concepts";
import { keyNumbers } from "@/lib/numbers";
import { oneEach, sameStory } from "@/lib/stories";
import { SOURCE_TYPES, TRACKS, ago, catName, cleanTitle, hostName, readMinutes, trackOf } from "@/lib/view";

const shortDay = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : "");

// The title, description and share preview of a story. They are made here, not in the page, so they are in the
// head of the first response a crawler reads. A story with nothing of our own on it (no summary, no why line,
// no lead) is kept out of the index: a page that only repeats a headline helps no one.
export async function generateMetadata({ params }: PageProps<"/story/[id]">): Promise<Metadata> {
  const { id } = await params;
  const it = await getStory(id).catch(() => null);
  if (!it) return { title: "Story not found · Postpaper", robots: { index: false } };

  const title = cleanTitle(it.title || it.url);
  const blurb = (it.why || fullText(it)).slice(0, 180);
  const image = imageSrc(it);
  const thin = !it.why && !(it.summary ?? []).length && !it.lead;
  return {
    title: `${title} · Postpaper`,
    description: blurb || undefined,
    alternates: { canonical: `/story/${encodeURIComponent(id)}` },
    robots: thin ? { index: false, follow: true } : undefined,
    openGraph: { type: "article", title, description: blurb || undefined, publishedTime: it.time, siteName: "Postpaper", locale: "en_IN" },
    twitter: { card: "summary_large_image", title, description: blurb || undefined },
  };
}

// The story as a NewsArticle for search engines. It says what the page is (a summary with a link on to the
// publisher's article, which isBasedOn names), not that Postpaper wrote the reporting.
function articleLD(it: Item, title: string, blurb: string, image: string | undefined, id: string) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: title.slice(0, 110),
    description: blurb || undefined,
    datePublished: it.time || undefined,
    image: image ? [image] : undefined,
    inLanguage: "en",
    isBasedOn: safeURL(it.url) || undefined,
    mainEntityOfPage: `${SITE_URL}/story/${encodeURIComponent(id)}`,
    publisher: { "@type": "Organization", name: "Postpaper", url: SITE_URL },
  }).replace(/</g, "\\u003c");
}

// One story on its own Postpaper page: the headline, our summary and the "why it matters"
// line, and a button that goes on to the publisher's article. The text is ours (a short
// summary), never the publisher's article, so the page points readers on rather than replacing it.
async function Story({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();

  const it = await getStory(id);
  if (!it) notFound();

  const title = cleanTitle(it.title || it.url);
  const category = it.category || "other";
  const track = trackOf(category);
  const publisher = hostName(it.source);
  const external = safeURL(it.url);
  const image = imageSrc(it);
  const body = fullText(it);
  const bullets = (it.summary ?? []).filter(Boolean);
  // Bullets cut off by an older version of the summariser end in an ellipsis; they are not shown on
  // the story page, which opens with the article's own first sentences instead (the lead).
  const whole = bullets.filter((b) => !/(…|\.\.\.)$/.test(b));
  const readable = whole.length >= 2 ? whole : it.lead ? [it.lead] : whole.length === 1 ? whole : [];
  const blurb = (it.why || body).slice(0, 180);
  // Figures named in the text the reader sees, found with rules (see lib/numbers.ts).
  const figures = keyNumbers([it.long, ...(it.summary ?? []), it.lead].filter(Boolean).join(" "));
  const extra = it.extra;
  const hasExtra = Boolean(extra?.context || extra?.impact || extra?.next?.text);

  // More from the same section, from the same cached call the section page makes.
  const more = await getDigest({ days: "7", category, pageSize: 8 }).catch(() => null);
  const related = oneEach((more?.items ?? []).filter((x) => x.id !== it.id && !sameStory(x, it))).slice(0, 3);
  // The glossary terms this story uses, matched in its own text (nothing is stored per story).
  const concepts = mentioned([it.title, it.why, ...(it.summary ?? []), it.lead].filter(Boolean).join(" "), await getConcepts());

  // The story so far: when the coverage of this event spans more than one day, lay it out oldest
  // first with this story marked; otherwise it stays a plain "also covered by" list.
  const days = new Set([it.time, ...(it.also ?? []).map((o) => o.time)].map((t) => (t ?? "").slice(0, 10)).filter(Boolean));
  const thread =
    days.size > 1
      ? [...(it.also ?? []), { id: it.id, title: it.title, source: it.source, time: it.time }].sort((a, b) => Date.parse(a.time ?? "") - Date.parse(b.time ?? ""))
      : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleLD(it, title, blurb, image, id) }} />
      <ReadProgress />
      <article className="story">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          {track && (
            <>
              <Link href={`/?track=${track}`}>{TRACKS[track].title}</Link>
              <span aria-hidden="true">/</span>
            </>
          )}
          <Link href={`/?category=${encodeURIComponent(category)}`}>{catName(category)}</Link>
        </nav>

        <div className="story-layout">
        {/* The left column takes the height of the right one and shows as much of this list as fits, in order (see
            FitColumns): the picture, then the background, then concepts, coverage and more from the section. A
            heading sits inside the first item of its list, so a cut never leaves a heading alone. */}
        <div className="story-left">
          {/* The picture sits over the site's tile, like on the cards: no image, or one that fails to
              load, leaves the tile instead of an empty space. */}
          <div className="media story-hero">
            <SiteTile source={it.source} />
            {image && (
              <>
                {/* The same picture, blurred, fills any bars a tall picture leaves beside it (see Media). */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="bd" src={image} alt="" aria-hidden="true" referrerPolicy="no-referrer" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="img" src={image} alt="" referrerPolicy="no-referrer" />
              </>
            )}
          </div>
          {hasExtra && (
            <dl className="extras flat" aria-label="Background and what to watch">
              {extra?.context && (
                <div>
                  <dt>Background</dt>
                  <dd><Decoded text={extra.context} /></dd>
                </div>
              )}
              {extra?.impact && (
                <div>
                  <dt>Who it affects</dt>
                  <dd><Decoded text={extra.impact} /></dd>
                </div>
              )}
              {extra?.next?.text && (
                <div>
                  <dt>What to watch</dt>
                  <dd>
                    {extra.next.date && <b className="when">{shortDay(extra.next.date)}</b>} <Decoded text={extra.next.text} />
                  </dd>
                </div>
              )}
            </dl>
          )}
          {concepts.length > 0 && (
            <ul className="flat fill" aria-label="Concepts in this story">
              {concepts.slice(0, 2).map((c, i) => (
                <li key={c.term}>
                  {i === 0 && <h2>Concepts in this story</h2>}
                  <b><Link href={`/concepts#${conceptId(c.term)}`}>{c.term}</Link></b>
                  <p>{c.body}</p>
                </li>
              ))}
            </ul>
          )}
          {it.also && it.also.length > 0 && (
            <ul className="flat also fill" aria-label={thread ? "The story so far" : "Also covered by"}>
              {(thread ?? it.also).slice(0, 4).map((o, i) => (
                <li key={o.id} className={o.id === it.id ? "here" : undefined}>
                  {i === 0 && <h2>{thread ? "The story so far" : "Also covered by"}</h2>}
                  {thread && <time dateTime={o.time}>{shortDay(o.time)}</time>}
                  {o.id === it.id ? <b aria-current="true">{cleanTitle(o.title)}</b> : <Link href={`/story/${encodeURIComponent(o.id)}`}>{cleanTitle(o.title)}</Link>}
                  <span>{o.id === it.id ? "you are here" : hostName(o.source)}</span>
                </li>
              ))}
            </ul>
          )}
          {related.length > 0 && (
            <ul className="flat also fill" aria-label={`More in ${catName(category)}`}>
              {related.map((r, i) => (
                <li key={r.id}>
                  {i === 0 && <h2>More in {catName(category)}</h2>}
                  <Link href={storyHref(r)}>{cleanTitle(r.title || r.url)}</Link>
                  <span>{hostName(r.source)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="story-right">
          <div className="story-intro">
        <h1>{title}</h1>
        <div className="byline">
          <span>
            <b>{publisher}</b>
            {it.source_type && SOURCE_TYPES[it.source_type] && <span className="stype">{SOURCE_TYPES[it.source_type]}</span>} · {ago(it.time, now)}
            {readMinutes(it.words) > 0 && <> · {readMinutes(it.words)} min read</>}
          </span>
          <span className="signals">
            <Signals it={it} />
          </span>
          <Importance value={it.importance} />
        </div>

        {it.why && (
          <aside className="callout">
            <span className="eyebrow">Why it matters</span>
            <p><Decoded text={it.why} /></p>
          </aside>
        )}


        {figures.length > 0 && (
          <section className="glance" aria-label="At a glance">
            <ul>
              {figures.map((f) => (
                <li key={f.figure}>
                  <b>{f.figure}</b>
                  {f.label && <span>{f.label}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}


            <div className="story-actions">
              {external && (
                <a className="btn primary" href={external} target="_blank" rel="noopener noreferrer">
                  Read the full article <span aria-hidden="true">↗</span>
                </a>
              )}
              <BookmarkButton id={it.id} title={title} source={it.source} time={it.time} />
              <Share path={`/story/${it.id}`} title={title} compact />
            </div>
          </div>
          <div className="story-main">
          <div className="story-tools">
            <ReadingControls />
          </div>

        <section aria-label="Summary" className="summary">
          <div className="summary-head">
            <h2>The short version</h2>
            <ReadAloud text={[title, it.why, ...(readable.length ? readable : [body])].filter(Boolean).join(". ")} />
          </div>
          {whole.length >= 2 ? (
            <ul>
              {whole.map((b, i) => (
                <li key={i}>
                  <Decoded text={b} /> <SaveNote story={it.id} title={title} text={b} />
                </li>
              ))}
            </ul>
          ) : readable.length ? (
            <p>
              <Decoded text={readable[0]} /> <SaveNote story={it.id} title={title} text={readable[0]} />
            </p>
          ) : body && <p>{body}</p>}
          {it.tags && it.tags.length > 0 && (
            <div className="tags">
              {it.tags.map((t) => (
                <span key={t}>#{t}</span>
              ))}
            </div>
          )}
        </section>

        {it.long && (
          <details className="summary detail">
            <summary>
              <h2>In more detail</h2>
            </summary>
            {it.long.split(/\n{2,}/).map((p, i) => (
              <p key={i}>
                <Decoded text={p} />
              </p>
            ))}
          </details>
        )}

        {/* Secondary reading, closed until asked for, so the page has one path: headline, why it matters, the short version. */}
        {((it.lead && whole.length >= 2) || (it.entities && it.entities.length > 0)) && (
          <details className="summary detail">
            <summary>
              <h2>More on this story</h2>
            </summary>
            {it.lead && whole.length >= 2 && (
              <>
                <h3 className="sub-h">How the story begins</h3>
                <p><Decoded text={it.lead} /></p>
              </>
            )}
            {it.entities && it.entities.length > 0 && (
              <>
                <h3 className="sub-h">Who and what is involved</h3>
                <p className="entity-chips">
                  {it.entities.map((name) => (
                    <span key={name} className="chip">
                      {name}
                    </span>
                  ))}
                </p>
              </>
            )}
          </details>
        )}

          {external && (
            <p className="read-on">
              Postpaper writes a short summary of each story and links to <a href={external} target="_blank" rel="noopener noreferrer">{publisher}</a>, the publisher. We are not the publisher.
            </p>
          )}
          </div>
        </div>
        </div>
        <FitColumns selector=".story-left" below={900} />
      </article>

      <Banner />
    </>
  );
}

export default function Page({ params }: PageProps<"/story/[id]">) {
  return (
    <main className="content" id="view">
      <Suspense fallback={<Loading />}>
        <Story params={params} />
      </Suspense>
    </main>
  );
}
