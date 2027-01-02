# Docs: start here

Postpaper (the code is called CrawlerX) crawls about 57 news and engineering sources, writes a short gist per article and publishes a newspaper-style site, a daily email, chat posts and study tools. This page tells you what to read, in what order, and which documents are only history.

When a document and the code disagree, the code wins. After the code, trust `CLAUDE.md`, `FEATURES.md` and `PROJECT_GUIDE.md`, in that order.

## The system in one picture

```
 GitHub Actions (crawl.yml, every 6 h; the 06:15 IST run is started by the Worker and sends the mail)
   │  crawlerx: crawl 57 sources ─► Neon Postgres ◄─ summarise (Gemini or extractive)
   │  prune ─► build-snapshot.sh ─► wrangler deploy
   ▼
 Cloudflare Worker (edge/worker.js) ── 1, 2, 7 day views and study files from the static snapshot
   ▲                 │ everything else (30-day view, search, stories outside the window, /img misses)
   │                 ▼ cached with Workers Cache
 Vercel: Next.js site (web/)        Render: crawlerx serve-only (WORKERS=0, READ_ONLY=true) ─► Neon
 (postpaper.in, renders on the server and calls the Worker through API_BASE_URL)
```

## Reading path: developer (about 2 days)

1. `../CLAUDE.md`: commands, the three run modes and the conventions that are easy to get wrong. It is short: read all of it.
2. `PROJECT_GUIDE.md`: the main reference. Read Parts 1 and 2 (product, architecture, daily pipeline) first. Then read Part 4 for the packages you will touch, Part 6 for the tables and Part 7 for the web app and the Worker.
3. `ONBOARDING_PHASE1.md`: the stack, the 20% to learn first, a code reading order and a 14-day plan.
4. `ONBOARDING_PHASE2_ONWARD.md`: the startup sequence, traced requests (`GET /digest`, login, one crawled URL), debugging with Delve, tests and data flow.
5. `../FEATURES.md`: one entry per subsystem with key files, schema dependencies and trade-offs. Read the entries for the area you will work on.
6. `DEPLOYMENT.md` sections 10 and 11: operations and the troubleshooting log. Check the "Current state" box at its top before you rely on the rest.
7. `../web/README.md`: the Next.js site. Also read `../web/AGENTS.md` before you change anything in `web/`.

Runbooks for specific tasks:

- `PRO_BOT_TAKEDOWN.md`: removing a site, setting up Pro with Razorpay, the Telegram bot, Slack and Discord teams.
- `DATA_REQUESTS.md`: a reader asks to see, fix or delete their data.

## Reading path: business analyst or product (about half a day)

1. `USER_GUIDE.md`: every page, the site map, the "I want to…" list and the honest limits. Use it with the live site open.
2. `BUSINESS_RULES.md`: every business rule in one place (content, sources, email, channels, accounts, Pro, retention, limits, KPIs), each with the code that enforces it. Its last section lists where other docs disagree with the code.
3. `PROJECT_GUIDE.md` Part 1: what the product is, plus the glossary.
4. `ROADMAP.md`: what is built, what is next, open follow-ups.
5. `MARKETING_PLAN.md`: audience, promise, channels, metrics and kill rules.
6. `PILOT.md`: the pilot plan and the questions for reader calls.
7. `PRO_BOT_TAKEDOWN.md` and `DATA_REQUESTS.md`: how Pro payments, takedowns and privacy requests work.

## Background and history (not needed to start)

| Document | What it is | Caution |
|---|---|---|
| `CONCEPTS.md` | Go concurrency and system design, taught through an early version of the code | Describes the design from before Postgres. The Go teaching holds; the file paths do not. |
| `INFRA_FEATURES_INTERVIEW.md` | Interview notes on Redis, Prometheus, fakesite and Docker compose | Redis, Prometheus and compose were **removed**. Each section ends with "Why removed". |
| `REFERENCE.md` | An older, shorter reference: quick start, deploy options, digest settings | `PROJECT_GUIDE.md` supersedes it. |
| `DEPLOYMENT.md` | The history of the free deployment, with the original settings | Sections 3 and 11 are history. The box at its top lists what changed since. |
| `study/` | A system design study guide in chapters | Draft: one chapter written so far. |

## Keeping the docs current

- After a change to behaviour, schema, config, limits or deploy, run `/ledger-update` (it updates `FEATURES.md`). Also fix the matching section of `PROJECT_GUIDE.md`.
- Do not hard-code counts that drift (number of sources, routes, migrations) without saying where to check them. `sources.json` has the source count and `.github/workflows/crawl.yml` has the job settings.
