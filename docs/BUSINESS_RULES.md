# Postpaper business rules

Postpaper is a free daily news briefing. It reads 57 publisher sections (`sources.json`) four times a day and writes an AI summary of each story.
It serves two editions: **UPSC** (civil-service exam readers) and **Engineering** (technology readers).
Reading the site, the daily email, the quiz and flashcards are free. There are no ads and no tracking cookies.
Revenue comes from **Pro** (a prepaid plan through Razorpay) and, optionally, one labelled **sponsor line** in the free email.
Readers, subscribers and Pro members are the only parties in the money flow. Publishers are not paid and can ask to be removed at any time.

**How to read this page.** Each rule has a pointer to the code that enforces it (`path:line` or `path` plus a function name). The code is the source of truth. Section 10 lists the places where an older document says something different.

---

## 1. Content

### 1.1 What counts as an article

Only articles appear in the digest, the email and the channels. Listing pages, tag pages and section fronts never do.

| Rule | Code |
|---|---|
| A page is an article when it has its **own published date**: a date `<meta>` tag, a dated schema.org Article, or a date in the URL. A bare `<time>` tag or `og:type=article` is not enough. | `internal/parse/parse.go:167` |
| If a source sets `article_prefixes`, **only** pages under those paths count, with or without a date. The prefix page itself (the section index) never counts. | `internal/frontier/frontier.go:83` `IsArticlePath`; `internal/crawler/crawler.go:505` |
| A source with `split_articles` turns one page of several topics into one item per topic. The container page is not an article. | `internal/crawler/crawler.go:503` |
| An error page served as a normal page ("not found" with status 200) is never an article. | `internal/crawler/crawler.go:514` `LooksLikeNotFound` |
| A story is labelled *opinion*, *explainer* or *analysis* from words in its URL path (for example `/opinion/`, `/explained/`). Opinion wins over the others. A plain report has no label. | `internal/kind/kind.go` `For` |
| Each publisher has a type: official, think-tank, news, analysis, company or project. Every host in `sources.json` must have one (a test checks it). | `internal/sourcetype/sourcetype.go`; `internal/scheduler/shipped_sources_test.go:133` |

### 1.2 Categories and editions

| Rule | Code |
|---|---|
| Every source has a **category**: a lowercase slug of 1 to 24 letters, digits or hyphens. An empty category shows as `other`. A test refuses a shipped source without one. | `internal/scheduler/sources.go:60`, `:198`; `shipped_sources_test.go:40` |
| Categories in use today: `tech` (36 sources), `world` (6), `funding` (5), `ai` (4), `india` (2), `editorial` (2), `upsc` (2). | `sources.json` |
| The category is stored on each page. Editing a source's category re-labels its old pages on the next crawl. | `CLAUDE.md` conventions; `internal/store/postgres.go` page upsert |
| **UPSC edition** = `india`, `world`, `upsc`, `editorial`. **Engineering edition** = `tech`, `ai`. | `internal/track/track.go:23`; copies in `web/lib/view.ts:21` and `edge/telegram.js` (must stay in step) |
| `funding` belongs to no edition. It feeds the Startups page and the email's "Startups and funding" section. | `internal/track/track.go:23`; `internal/digestmail/render.go:147` |
| The **email** is one general "Top news" edition for everyone, whatever edition a reader picked at signup. Telegram and Slack/Discord posts still use the per-edition lists. | `internal/digestmail/run.go:157`; `internal/api/subscription.go:127` |
| Indian Express must always be in the default sources (a test enforces it). | `internal/scheduler/shipped_sources_test.go:63` |

### 1.3 Ranking, importance and story grouping

| Rule | Code |
|---|---|
| The AI gives each story an **importance score from 1 to 5** (5 = major national or global news). Values outside 1 to 5 are clamped. | `internal/summarize/enrich.go:67`, `:290` |
| An unscored story counts as **2**. | `web/lib/view.ts:33`; `internal/digestmail/render.go:35` |
| Lead and "Top stories" lists sort by importance, then by newest first. | `web/components/ranked.tsx:14`; `web/components/views.tsx:85` |
| A story scored 4 or 5 is labelled **"Key story"**. | `web/components/article.tsx:101` |
| Stage 1 enrichment (why it matters, tags, importance, names) covers summarised articles from the last **7 days**, up to **100 per run**, newest first. | `internal/scheduler/scheduler.go:367` |
| Stage 2 (long summary, concepts, flashcards, UPSC exam lens) covers the **9** most important stories of the last **48 hours** per run. Exam categories go first. | `internal/scheduler/scheduler.go:369`, `:371` |
| **Same-event grouping** uses no AI. Two stories from different sites are the same event when they were published within **72 hours** and share at least **3** distinctive headline words, plus either half of the shorter headline's words or a word overlap (Jaccard) of **0.45**. | `internal/group/group.go:25` |
| Grouping looks back **30 days**, at most **5,000** headlines per run. | `internal/scheduler/scheduler.go:332` |
| A list shows each event once: the best-ranked item stands for the group, with "+N more outlets". | `web/lib/stories.ts:12` `oneEach` |
| **Underreported** = important stories from the last 2 days that only one source carried. | `web/app/underreported/page.tsx:21` |
| **Monthly compilation**: stories with importance 3 or more, at most 12 per syllabus area (the first tag). Compilations outlive the pages. | `internal/compile/compile.go:20`, `:22` |
| **Daily quiz**: 5 questions per edition, needs at least 4 articles. | `internal/summarize/quiz.go:18` |

### 1.4 Digest windows, edition day and refresh schedule

| Rule | Code |
|---|---|
| The site offers **1, 2, 7 or 30 days**. The web default is **2 days**. Any other value falls back to the default. 24 stories per page, at most 100 pages, search up to 80 characters. | `web/lib/view.ts:4` `parseView` |
| The API accepts 1 to 30 days; its own default is 1 day. A window is "now minus N days", not calendar days. | `internal/api/api.go:445` `digestQuery` |
| 1, 2 and 7 days come from the static snapshot at the edge (fast, no database). 30 days and text search go to the Render origin. | `edge/worker.js:26`, `:153` |
| The **edition day** is the calendar day in **India time (Asia/Kolkata)**. The quiz, the intro, email deliveries and archive days are stored per edition day. | `internal/api/api.go:436` `editionZone`; `.github/workflows/crawl.yml:52`; `internal/config/config.go:181` |
| **Crawl runs** at 00:30, 06:30, 12:30 and 18:30 UTC = **06:00, 12:00, 18:00 and 00:00 IST**. | `.github/workflows/crawl.yml:10` |
| A Cloudflare cron at **06:15 IST** starts an extra run with `send_mail=true`. Only that run (or a manual run with the box ticked) sends the email and channel posts. | `edge/wrangler.toml` `crons` `45 0 * * *`; `edge/worker.js:52`; `crawl.yml:172` |
| The site's news changes only when a crawl run publishes a new snapshot. | `edge/worker.js:18` |
| **Quality gate**: a run fails if the AI key was rejected, or if fewer than **20** new articles arrived in 24 hours (`MIN_NEW_ARTICLES`). A failed run skips pruning, the snapshot and the mail, so the last good edition stays up. | `crawl.yml:99` |
| A crawl waits at most 30 minutes for sites; the whole job has 75 minutes. | `crawl.yml:29`, `:42` |
| A Render keep-awake ping runs every 10 minutes from **06:30 to 23:20 IST**. | `edge/wrangler.toml` `crons` `*/10 1-17 * * *` |

---

## 2. Sources, robots and takedowns

| Rule | Code |
|---|---|
| To add a source: run `cmd/checksource` on the seed URL, read its verdict (WORKS, PARTIAL, NO) and its robots.txt AI-policy note, then add an entry with `name`, `seed`, `category` and path prefixes to `sources.json`. Add its host to `internal/sourcetype`. | `cmd/checksource/main.go`; `internal/scheduler/sources.go` `ParseSources` |
| `max_depth` is 0 to 10 (default 1). `days_back` is 0 to 30 and needs a `{date:...}` seed. | `internal/scheduler/sources.go:22`, `:204` |
| At most **60** distinct sites (`MAX_SITES`). Startup fails above it. | `crawl.yml:53`; `internal/scheduler/sources.go:251` `CheckSiteLimit` |
| The crawler obeys robots.txt for its own user agent (RFC 9309). A server error on robots.txt means "disallow all" until it recovers. | `internal/robots/robots.go` |
| The AI-policy note (which AI bots a site disallows) is for information. The owner decides. It is shown on `/sources`. Sites that block bots are never worked around. | `cmd/checksource/main.go:273`; `web/app/sources/page.tsx:70`; `CLAUDE.md` |
| Politeness: at least **1 second** between requests to one host, at most **2** at once per host. A longer `Crawl-delay` from the site wins. | `internal/config/config.go:159` |
| **Takedown**: add the host to `BLOCKED_HOSTS` (with or without `www.`). The site is then never crawled. This includes sources seeded elsewhere that may follow links onto it. | `internal/scheduler/sources.go:263` `DropBlocked`; `cmd/crawlerx/main.go:197` |
| On the next run, `cmd/takedown` deletes the site's stored pages and its stories in monthly compilations. The snapshot is built without it. | `crawl.yml:139`; `cmd/takedown/main.go`; `scripts/build-snapshot.sh:251` |
| The public promise is removal "usually within a day", no reason needed. | `web/app/sources/page.tsx:80` |

---

## 3. Email

| Rule | Code |
|---|---|
| **Double opt-in.** Signup stores an unconfirmed address and mails a confirm link. Nothing is sent until the reader presses the button on `/confirm`. The button sends a POST, so mail scanners cannot confirm by accident. | `internal/api/subscribe.go:132` `subscribe`, `:196` `confirm`; `web/app/confirm` |
| The signup answer is the same for new, pending and confirmed addresses, so nobody can test who subscribed. | `internal/api/subscribe.go:129` |
| A form cannot change a confirmed reader's choices. A reader who unsubscribed and signs up again starts over unconfirmed, with a new token. | `internal/api/subscribe.go:173`; `internal/store/postgres.go:711` `Subscribe` |
| At most one confirmation mail per address every **10 minutes**. | `internal/api/subscribe.go:53` `confirmGap` |
| Choices: **length** `1min` (headlines and why it matters) or `7min` (summaries). Default `1min`. | `internal/track/track.go:19` |
| Choices: **frequency** `daily` or `weekly`. Weekly goes out on **Sunday** with the top stories of 7 days. Unknown values become daily. | `internal/track/track.go:51`; `internal/digestmail/run.go:21`, `:132` |
| Choices: **topics**, up to **5**, each up to 40 characters. Each topic gets its own short section: 2 stories per topic, 6 at most. | `internal/track/track.go:71`; `internal/digestmail/render.go:298` |
| **Send time**: the 06:15 IST run holds the mail until **07:00 IST**. Any other or later run sends at once. | `crawl.yml:189` |
| **One mail per subscriber per edition day.** Reruns skip anyone already recorded. | `internal/digestmail/run.go:146`; table `deliveries` |
| No mail when fewer than **3** articles are new in the last 24 hours. | `cmd/senddigest/main.go:53` |
| Edition size. 1-minute read: 10 top stories, then 4 per section. 7-minute read: 6 top stories, then 3 per section. At most 6 sections, at most 4 stories from one site. | `internal/digestmail/render.go:25`, `:140` |
| Every headline links to the story page on Postpaper, not to the publisher. | `internal/digestmail/render.go:39` |
| Recipients: confirmed, not unsubscribed, not bounced. **Pro members are mailed first.** | `internal/store/postgres.go:1097`; `internal/digestmail/run.go:122` |
| **Provider: Brevo.** `MAIL_PROVIDER=log` only prints mails. A real send needs `MAIL_FOOTER` (sender name and postal address) and `PUBLIC_API_URL`. | `internal/config/config.go:346`; `cmd/senddigest/main.go:91` |
| **Send cap: 250 mails per day** (Brevo free plan: about 300 per day, and confirmations count too). The rest wait for the next run. | `cmd/senddigest/main.go:51`; `internal/digestmail/run.go:150` |
| The send stops after 5 failures in a row, on a refused account, or on a rate limit. | `internal/digestmail/run.go:18`, `:176` |
| **Unsubscribe.** Every mail has an unsubscribe link (a page with a button) and a one-click unsubscribe header. Unsubscribing keeps the address, marked unsubscribed. | `internal/digestmail/render.go:578`; `internal/api/subscribe.go:222`; `web/app/unsubscribe` |
| **Manage link.** The mail footer links `/manage?token=...`, where a reader changes length, frequency and topics, unsubscribes, or deletes their data. Editions cannot be changed there. An unsubscribed reader gets "sign up again". | `internal/api/subscription.go:96`; `web/app/manage` |
| **Lost manage link**: `/login` → "Newsletter subscribers" mails a fresh link. Only active subscribers get it, at most once per **2 minutes** per address, and the answer is always the same. | `internal/api/subscription.go:18`, `:239` |
| A logged-in account with a **confirmed** email can manage the newsletter from `/account/newsletter`. | `internal/api/account_newsletter.go:8` |
| **Bounces**: a Brevo hard bounce, blocked or invalid address stops mail. A spam complaint also unsubscribes. Opens and clicks are ignored. | `internal/api/brevo.go:18` |
| **Sponsor line**: one labelled line, only when both text and an http(s) link are set. Never in a Pro member's mail. | `internal/digestmail/run.go:231` `sponsorFor` |

---

## 4. Channels

| Rule | Code |
|---|---|
| **Telegram channels**: one post per edition per day, to `TELEGRAM_CHAT_UPSC` and `TELEGRAM_CHAT_ENGINEERING`. It is a 1-minute read of at most 5 stories plus a quiz link. It is skipped with fewer than 3 stories. | `internal/digestmail/channels.go:39` `RunChannels`; `internal/config/config.go:225` |
| Telegram failure: a rate limit ends the step until the next run. Other failures move on to the next channel. If every post fails, the job turns red. A mail outage never blocks the channels. | `internal/digestmail/channels.go:74`; `cmd/senddigest/main.go:116` |
| **Telegram bot** runs at the edge from the snapshot (no database, no AI). Commands: `/today` (top 5), `/topic <words>` (last 7 days), `/quiz`, `/brief`, `/help`. It stores no chat ids or messages. | `edge/telegram.js:1`; `web/app/privacy/page.tsx:98` |
| **Slack/Discord teams** need `TEAM_POSTS=true`. A team pastes an incoming-webhook address and picks an edition. Only `hooks.slack.com/services/...` and `discord.com/api/webhooks/...` addresses over https are accepted. | `internal/api/teams.go:25` `joinTeam`; `internal/chat/chat.go` |
| A welcome test message is posted at once. If the channel refuses it, the connection is not kept. Joining again with the same address posts nothing. | `internal/api/teams.go:63` |
| Teams get one post per day, at most 5 stories. Each post has a "Stop these posts" link that deletes the connection. | `internal/digestmail/teams.go:22`; `internal/api/teams.go:84` `stopTeam` |
| Teams failure: a webhook that answers 404 or 410 is removed at once. Refusals (400, 401, 403) on **3** runs in a row remove it. A rate limit stops until the next run. | `internal/digestmail/teams.go:35`, `:87`; `internal/chat/chat.go:31` |

---

## 5. Accounts (optional)

| Rule | Code |
|---|---|
| **Signup**: a username of 3 to 24 lowercase letters, digits or `_`, and a password of 10 to 200 characters that is not the username. Email is optional. | `internal/api/account.go:35`, `:89` `checkPasswordRules`; `internal/api/password.go:20` |
| **10 recovery codes** are shown once at signup and can be remade. | `internal/api/account_more.go:12` |
| Sessions last **30 days**. "Log out everywhere" ends them all. | `internal/api/account.go:21` |
| **Email verification**: an added email gets a confirm link valid **24 hours**. Until it is confirmed, the email cannot be used to log in or reset. | `internal/api/account_email.go:12`; `internal/store/accounts_postgres.go:68` |
| **Password reset** by email: the link works once and lasts **1 hour**. It ends every session. Without a confirmed email, use a recovery code. | `internal/api/account_email.go:13`, `:123` |
| **Lockout**: 8 wrong tries for one username (or email) in **15 minutes** gives "wait 15 minutes". More than 120 wrong tries site-wide slows every try, but locks nobody out. | `internal/api/account.go:26`, `:191` `throttled`; `internal/api/admin.go:35` |
| Sign in with Google (optional) keeps only Google's anonymous id, never the email. A new Google user gets a generated `reader_xxxxxx` username. | `internal/api/google.go:17`, `:97` |
| **What syncs**: bookmarks (up to 300), revision-map marks (300), flashcard progress (5,000 cards), reading streak, missed quiz questions (30). The Pro notepad syncs separately (section 6). | `internal/api/account_sync.go:22` |
| A Pro membership can be linked to an account with the Pro token or the Razorpay payment id. A membership already linked elsewhere is refused. | `internal/api/account.go:440` `accountLinkPro` |
| **Admin**: only usernames in `ADMIN_USERNAMES`, plus a shared `ADMIN_PASSWORD` of 12 or more characters. Sessions last 7 days. 8 failures per 15 minutes locks that login. | `internal/api/admin.go:29` |

---

## 6. Pro

| Rule | Code |
|---|---|
| **Plans** (`PRO_PLANS`, paise:days): **Rs 99 = 31 days**, **Rs 249 = 92 days**. A bad or duplicate amount stops startup. | `internal/config/config.go:221`, `:446` `ParsePlans` |
| Button labels and links on `/pro` come from `PRO_MONTHLY_*` and `PRO_QUARTERLY_*` on Vercel. With no link set, the page says "Pro is opening soon". | `web/lib/site.ts:10`; `web/app/pro/page.tsx:12` |
| **Pro unlocks**: no sponsor line; a printable day and week (`/pro/edition`); being mailed first; a synced notepad with tags and search (up to 10,000 notes). | `web/app/pro/page.tsx:18`; `internal/api/pro_notes.go:18` |
| Pro also unlocks **Ask** (`/ask`): questions up to 300 characters, answered only from recent stories, with sources. It is not listed on `/pro`. | `internal/api/ask.go:52` |
| Free for everyone: reading, the notepad on one device, quiz, flashcards, streak. | `web/app/pro/page.tsx:31` |
| **Razorpay flow**: the buyer pays on a Razorpay Payment Page using the **same email they subscribe with**. Razorpay calls `/billing/razorpay`, and the signature is checked with the webhook secret. | `internal/api/billing.go:42` |
| Only a **captured INR** payment whose amount matches a plan buys days. Other amounts buy nothing: they are logged and kept in `pro_unmatched` for the admin Pro tab. | `internal/api/billing.go:84`, `:90` |
| Each payment id counts **once**, so a repeated webhook cannot extend twice. | `internal/store/postgres.go:1252` `ProExtend` |
| A payment while active **adds** days to the current end date. After expiry it starts from now. | `internal/store/postgres.go:1260` |
| A welcome mail (new member) or a "renewed" mail carries the private link and the end date. | `internal/api/billing.go:116`; `internal/mail/pro.go` |
| **No automatic renewal.** One reminder mail per period, **3 days** before the end. | `internal/digestmail/proreminder.go:14`; `web/app/pro/page.tsx:52` |
| The admin can grant 1 to 366 days (through the same once-per-payment-id rule) or revoke. Revoking keeps notes and payment records. Both actions are written to `admin_audit`. | `internal/api/admin_pro.go:16`, `:113`, `:175` |

---

## 7. Data retention and privacy

| Data | Kept for | Code |
|---|---|---|
| Pages (news text) | `PAGE_RETENTION_DAYS`, default **60**, never below **30**. Undated pages are kept. | `crawl.yml:50`, `:118` |
| Crawl records | **3 days** | `crawl.yml:121` |
| Deliveries, channel posts, job runs, quizzes, intros | **60 days** | `crawl.yml:125` |
| Unconfirmed signups | deleted after **30 days** | `crawl.yml:135` |
| Confirmed and unsubscribed subscribers | until they delete. The unsubscribed row is the record that they asked for no mail. | `crawl.yml:131` |
| Accounts, synced data, Pro members, Pro notes | until the person deletes or asks | `internal/store` (no automatic deletion); `docs/DATA_REQUESTS.md:108` |
| `pro_payments` (payment id, email), `pro_unmatched` (plus amount), `admin_audit` | **kept** for accounting and audit | `crawl.yml:124`; `internal/db/migrations/00020_pro_members.sql` |
| Telegram bot users, readers without an account | nothing stored | `web/app/privacy/page.tsx:98` |

| Deletion rule | Code |
|---|---|
| Subscriber: "Delete my data" on the manage page erases the address, choices and delivery records at once. | `internal/api/subscription.go:270` |
| Account: "Delete account" removes sessions, codes, Google link and synced data. | `internal/api/account_more.go:171` |
| Pro member: no self-serve delete. Write to the contact address; the payment record stays. | `docs/DATA_REQUESTS.md:12` |
| Admin removal of a subscriber writes only the id to the audit log, never the address. | `internal/api/admin_dashboard.go:273` |
| Analytics show counts only, never an address. | `internal/api/subscription.go:184` |

---

## 8. Limits

| Limit | Value | Code |
|---|---|---|
| Newsletter signups, team joins, Ask questions | **30 per minute** each, site-wide (per server process, not per person) | `internal/api/subscribe.go:24`, `:31` |
| Confirm mail / manage-link mail per address | 10 min / 2 min | `subscribe.go:53`; `subscription.go:18` |
| Login, recovery code, reset, Pro link | 8 wrong tries per key in 15 min | `internal/api/account.go:26` |
| AI time per run (`LLM_BUDGET`) | **12 minutes**. Unfinished work waits for the next run. | `crawl.yml:45`; `internal/config/config.go:194` |
| AI requests per run (`LLM_MAX_REQUESTS`) | **220** bulk requests, retries included (about 30 is normal). Long summaries, concepts, quiz and intro do not count. | `crawl.yml:48`; `internal/scheduler/scheduler.go:59`, `:130` |
| Quota exhausted | a second rate limit after a pause ends all AI work for that run | `internal/scheduler/quota.go:8` |
| AI pacing | one request per 5 seconds; model `gemini-3.5-flash-lite` | `internal/summarize/gemini.go:20`, `:100` |
| Summary window | articles dated within **7 days** get a summary | `crawl.yml:62` |
| Glossary explainers | 12 per run | `internal/scheduler/scheduler.go:445` |
| Email | 250 per day (Brevo free plan about 300) | `cmd/senddigest/main.go:51` |
| Database | 500 MB assumed (Neon free); the admin Storage table warns from **70%** | `internal/config/config.go:193`; `internal/api/admin_dashboard.go:73` |
| Render | sleeps after 15 min idle; kept awake 06:30 to 23:20 IST (about 527 of 750 free hours a month) | `edge/wrangler.toml` |
| Cloudflare Worker | 100,000 requests a day on the free plan | `edge/wrangler.toml` `[cache]` |
| Snapshot pictures | a picture over 3 MB shows a site tile instead | `scripts/build-snapshot.sh:47` |

---

## 9. KPIs and analytics

**Where to look:** the admin dashboard at `/admin` (`/analytics` redirects there). Tabs: Audience, Content, Emails, Subscribers, Pro. `web/app/analytics/page.tsx`; `web/components/admin-dashboard.tsx`

| Measured | Where | Code |
|---|---|---|
| Subscribers: active, waiting to confirm, unsubscribed; confirm rate; progress to a goal of **500** active | Audience | `web/components/analytics-board.tsx:6`; `internal/api/subscription.go:186` |
| Per day: signups, confirmations, unsubscribes, mails sent (1 to 365 days, India time) | Audience | `internal/store/store.go:842` `AudienceDay` |
| Signups and confirm rate per campaign tag (`utm_source`; empty = "direct") | Audience | `internal/api/subscription.go:224`, `:20` `cleanSource` |
| Readers by length (1min/7min) and most-followed topics | Audience | `internal/store/store.go:824` `Audience` |
| Mails today against the 300 limit; sent / not yet sent | Emails | `web/components/admin-tabs.tsx:10` |
| Articles per day; backlog per AI stage; storage per table; source health (last run, failures, "silent" = no article in 3 days) | Content | `internal/api/admin_dashboard.go:60`, `:89` |
| Pro members and end dates, unmatched payments, admin actions | Pro | `internal/api/admin_pro.go:52` |
| New articles per run and the 20-article floor | crawl job log | `crawl.yml:107` |

**Not measured:** page views and visitors (no web analytics, no tracking cookie); email opens and clicks (Brevo events ignored); Telegram bot use; Slack/Discord post reads; Pro page visits and conversion; Pro revenue totals; renewal rate. `internal/api/brevo.go:18`; `web/app/privacy/page.tsx:108`

---

## 10. Conflicts found

In every case below, the code wins and this page follows it.

| Doc says | Code says |
|---|---|
| `docs/PROJECT_GUIDE.md:205` and `:926`: stage 1 enrichment covers the last 48 hours, up to 60 per run. | `internal/scheduler/scheduler.go:367-368`: 7 days, up to 100 per run. |
| `docs/PROJECT_GUIDE.md:206`: stage 2 covers the top 5 stories. | `internal/scheduler/scheduler.go:371`: `detailLimit = 9`. |
| `docs/PROJECT_GUIDE.md:939`: grouping is capped at 1,500 headlines from the last four days. | `internal/scheduler/scheduler.go:332-333`: 30 days, 5,000 headlines (`PROJECT_GUIDE.md:204` agrees with the code). |
| `docs/PRO_BOT_TAKEDOWN.md:57`: "The next crawl run posts the edition to every connected channel." | `.github/workflows/crawl.yml:172`: only a run started with `send_mail` posts (the 06:15 IST dispatch or a manual run with the box ticked). |
| `docs/PRO_BOT_TAKEDOWN.md:11`: remove stories at once by running "the same `DELETE`" by hand. | `.github/workflows/crawl.yml:139`; `cmd/takedown/main.go`: the takedown also deletes the site's stories in monthly compilations. A bare `DELETE` on pages leaves those behind. Run `cmd/takedown`. |
| `.github/workflows/crawl.yml:10` (comment): runs at 06:00, 11:30, 17:30 and 23:30 IST. | Same file, the cron `30 0,6,12,18 * * *` (UTC): 06:00, 12:00, 18:00 and 00:00 IST. Comment fixed on 2027-01-02. |
| `web/app/privacy/page.tsx:84`: for Pro "we receive the payment id, the amount and the email … and keep them". | `internal/db/migrations/00020_pro_members.sql:12`: `pro_payments` keeps only payment id and email. The amount is kept only for unmatched payments (`00036_admin_audit_pro_unmatched.sql:16`). `docs/DATA_REQUESTS.md:25` agrees with the code. |
