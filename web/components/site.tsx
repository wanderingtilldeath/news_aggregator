import Link from "next/link";
import { Suspense } from "react";
import Logo from "./logo";
import { FOOTER } from "@/lib/menu";
import { ActiveNav, PlainNav } from "./primary-nav";
import MoreMenu, { ActiveMoreMenu } from "./more-menu";
import PlayMenu, { ActivePlayMenu } from "./play-menu";
import CityWeather from "./city-weather";
import AccountLink from "./account-link";
import BookmarksLink from "./bookmarks-link";
import NotepadLink, { ActiveNotepadLink } from "./notepad-link";
import ThemeToggle from "./theme-toggle";
import BarMark from "./bar-mark";
import SearchBox from "./search-box";
import Today from "./today";
import StreakBadge from "./streak-badge";

// The nameplate: today's date, the paper's name between rules, and on the right a free-by-email button over the reader's city and weather. It scrolls
// away; the sections bar below it stays.
export function Masthead() {
  return (
    <header className="masthead">
      <div className="wrap">
        <div className="mast-row">
          <Today />
          <div className="mast-center">
            <Logo size="lg" />
          </div>
          <div className="mast-right">
            <StreakBadge />
            {/* A plain anchor: next/link skips the scroll when the hash is already #subscribe. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="btn primary small mast-cta" href="/#subscribe">
              Get it free by email
            </a>
            <CityWeather />
          </div>
        </div>
      </div>
    </header>
  );
}

// The sections, plus search and the theme switch. This bar is sticky, so they are always in reach.
export function SectionBar() {
  return (
    <div className="sectionbar">
      <div className="wrap bar">
        <BarMark />
        <nav className="primary-nav" aria-label="Sections">
          <Suspense fallback={<PlainNav />}>
            <ActiveNav />
          </Suspense>
        </nav>
        <Suspense fallback={<PlayMenu />}>
          <ActivePlayMenu />
        </Suspense>
        <Suspense fallback={<MoreMenu />}>
          <ActiveMoreMenu />
        </Suspense>
        <span className="bar-sep" aria-hidden="true" />
        <SearchBox />
        <div className="bar-tools">
          <BookmarksLink />
          <Suspense fallback={<NotepadLink />}>
            <ActiveNotepadLink />
          </Suspense>
          <AccountLink />
        </div>
        <ThemeToggle />
      </div>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap row-links">
        <Logo size="sm" />
        <nav aria-label="Footer" className="footer-cols">
          {FOOTER.map((g) => (
            <div key={g.title}>
              <h2>{g.title}</h2>
              <ul>
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <p className="wrap fine">Every story page links to the original publisher. Summaries and the &ldquo;why it matters&rdquo; lines are generated from the article text.</p>
    </footer>
  );
}
