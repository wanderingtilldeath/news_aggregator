# System design guide
- This guide explains how the whole system fits together, so you can draw and explain it in a design interview.
- Part 1 looks at the whole system from above, which interviewers call the "high-level design".
- Part 2 zooms into each piece, which interviewers call the "low-level design".
- Numbers marked *(verify)* are estimates to check before an interview.
## Part 1. The whole system
### The Problem
- Every day, the project reads the news from 57 websites and writes a short summary of each article.
- It shows them on a fast website that looks like a newspaper, and sends them by email and to chat apps.
- It must be polite to the websites it reads and keep working even if it is stopped halfway.
- It must load quickly for readers, stay safe from misuse, and cost nothing to run.
- The crawl runs four times a day and finds hundreds of new articles daily *(verify)*.
- Far more people read the site than the site writes, and most of them look at the same few pages: the last one, two or seven days.
### The Big Picture
```
Scheduled job (GitHub Actions) --> crawler program --> database (Neon Postgres) <-- website backend (Render)
        |                              +--> AI summaries (Gemini)                          ^ less common requests
        +--> ready-made files --> Cloudflare (edge) <-- website (Vercel) <-- reader's browser
        +--> daily posts --> email, Telegram, Slack, Discord
```
- There are two journeys to follow: how news gets in, and how a reader sees it.
- **News in**: a scheduled job starts the crawler, which visits every website.
- While it crawls, another part writes summaries for new articles in small groups.
- When the crawl ends, the program groups stories that several sites covered, picks the important ones, and writes the quiz and a short intro.
- The job then removes old data, turns the latest news into ready-made files, uploads them, and sends the daily posts.
- **News out**: the reader's browser asks the website, and the website asks Cloudflare, a service that runs close to the reader.
- Cloudflare answers the common pages straight from the ready-made files.
- Only rarer requests, such as a search or the 30-day view, travel all the way to the backend and the database.
### Where the Data Lives
- There is only one place that stores data: the Postgres database.
- It holds the crawler's to-do list, the articles, readers' accounts, payments, and a record of which daily jobs have run.
- Each processing step, such as writing a summary, stamps the article with the time it was done.
- If a run stops halfway, the next run carries on with the articles that have no stamp yet.
- Running a step twice does no harm, because stamped articles are skipped.
- The ready-made files on Cloudflare are a copy of the most-read pages, rebuilt after every run.
### The Big Decisions
- The same program can play three roles, depending on its settings: do everything, only answer website requests, or only crawl.
- This lets each free service run just the part it can afford.
- The heavy crawling runs in the scheduled job, because the free website server has very little memory.
- The most popular pages are prepared in advance and served from Cloudflare, so most readers never reach the backend.
- The database also acts as the crawler's to-do list, so there is no extra system to run.
- The AI is asked about many articles in one request to stay within the free limit.
- If the AI limit is hit, the program waits and tries again instead of giving up.
### Staying Alive
- Stopping the program at any moment loses nothing.
- The to-do list gives unfinished jobs back after a timeout, and the time stamps let every step pick up where it stopped.
- A record per job per day stops the same daily run from happening twice.
- When an outside service fails, the program falls back to something simpler; if the AI is down, it picks key sentences from the article itself.
- The image service only fetches pictures for known articles and refuses addresses inside private networks.
- The public server cannot start crawls, and the web page never treats article text as code.
- The crawler always follows each site's rules for robots.
### Growing Pains
- If many more people read the site, Cloudflare already takes most of the load; the next step is a backend that never sleeps.
- If the project read many more websites, it would ask for jobs in batches, run more crawlers, and share the "don't visit too often" rule between them.
- At a hundred times the size, it would need a dedicated queue, a proper search engine, separate storage for images, and extra read-only copies of the database.
- Looking back, it would be worth giving each crawl job's hold its own ID.
- It would also be worth writing the news filters once, instead of once in Go for the backend and again in JavaScript for Cloudflare.
## Part 2. Inside each piece
- Each piece answers four questions: what it does, what it stores and promises, how it handles many workers at once, and which unusual cases it must handle.
### The to-do list (frontier)
**What it does**
- It keeps the addresses the crawler still has to visit, and remembers every address it has seen.
- Being polite to websites is not its job; the crawler handles that.
- It is an interface with functions to add addresses, take a job, finish a job, put a job back for later, and count jobs.
- It has two versions: one backed by the database, and one kept in memory for tests.
**What it stores and promises**
- Each address appears once per crawl, identified by the crawl and a fingerprint of the address.
- Adding an address that is already there never creates a copy.
- Taking a job always gives the waiting address closest to the start page.
- Finishing a job only works while the job is still taken.
- A job moves from waiting, to taken, to a final state: done, failed, blocked, skipped or given up.
- After five failed tries, a job is given up.
**Many workers at once**
- Many workers, even in different programs, can ask for jobs at the same moment.
- The database skips jobs that are already held, so no two workers get the same one.
- The in-memory version uses a simple lock instead.
**Unusual cases**
- The same address may appear twice in one batch, or be spelled two ways.
- An address may be found again by a shorter route.
- A worker may be so slow that its hold runs out while it is still working.
- A new version of the list, such as one built on a dedicated queue, only has to follow the interface and pass the same tests.
### Still to write
- Workers, polite fetching, reading pages, storing articles, the daily scheduler, summaries, grouping stories, images, the website backend and Cloudflare, accounts and payments.
