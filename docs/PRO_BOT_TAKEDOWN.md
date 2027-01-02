# Setup: Pro, the Telegram bot and takedowns

Everything here is optional and free to run. Do the parts you need.

## Takedown of a site

A publisher asks you to stop (the contact address is `CONTACT_EMAIL` on the web site, shown on `/sources`).

1. Add the host to the GitHub repository variable `BLOCKED_HOSTS` (comma separated, for example `www.example.com`). With or without `www.` both work.
2. Run the `crawl` workflow, or wait for the next scheduled run. It skips the site, deletes its stored pages in the "Prune old rows" step, and builds a snapshot without it, so its stories and its row on `/sources` disappear.
3. Also set `BLOCKED_HOSTS` on Render if that service runs the daily job. To remove the stories at once, run `go run ./cmd/takedown` by hand with `DATABASE_URL` and `BLOCKED_HOSTS` set. It deletes the stored pages and also the site's stories in the monthly compilations, which a bare `DELETE` on `pages` would leave behind.

## Pro with Razorpay

Pro has two plans: 99 rupees for a month (31 days) and 249 rupees for three months (92 days). Each is paid through its own Razorpay Payment Link, so no checkout code or API key is needed. It needs a Razorpay account with business verification.

1. In Razorpay, create two reusable pages or links: one for 99 rupees and one for 249 rupees, each with a fixed amount and no extra fees on top. Use **Payment Pages** if your dashboard offers them: a plain Payment Link is made for one customer and stops working after one payment. The page must collect the buyer's email. Copy both addresses.
2. Razorpay: Settings, Webhooks, Add. URL `https://<your Worker address>/billing/razorpay` (the Worker passes it to Render). Events: tick `payment.captured` (a Payment Page sends this one) and `payment_link.paid`. Choose a secret. One webhook serves both links.
3. Render environment: `RAZORPAY_WEBHOOK_SECRET` (that secret) and, only if you change a price, `PRO_PLANS`. The default `9900:31,24900:92` means "a payment of 9900 paise buys 31 days, 24900 paise buys 92". The server decides the days from the amount paid, so the two numbers must match your links.
4. Vercel environment, then redeploy: `PRO_MONTHLY_URL` and `PRO_QUARTERLY_URL` (the two links). `PRO_MONTHLY_PRICE` and `PRO_QUARTERLY_PRICE` default to "Rs 99 a month" and "Rs 249 for 3 months".
5. Test with a Razorpay test-mode link of each price. The member gets a welcome mail with a private link and the end date: about 31 days after the first, about 92 days after the second. A repeated payment never extends twice, and a payment whose amount is in no plan is logged (`billing: payment amount matches no plan`) and buys nothing.

A member is matched to the daily email by the email address they paid with, so they must subscribe with that address. Pro mails are sent first, have no sponsor line and link a printable edition and week. A second payment while active adds its days to the end of the current period.

## The Telegram bot

It runs in the Cloudflare Worker, reads the published snapshot and costs no database or model call.

1. Use the bot you already made with @BotFather (the one that posts to your channels), or create one.
2. Add two Worker secrets, from the `edge` folder: `npx wrangler secret put TELEGRAM_BOT_TOKEN` and `npx wrangler secret put TELEGRAM_WEBHOOK_SECRET` (any long random string).
3. Point Telegram at the Worker, once (use your own values):

   ```sh
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -d "url=https://<your Worker address>/telegram/webhook" \
     -d "secret_token=<the same TELEGRAM_WEBHOOK_SECRET>"
   ```

4. In @BotFather, send `/setcommands`, choose the bot and paste:

   ```text
   today - The five most important stories
   topic - Newest stories about a word, for example /topic rbi
   quiz - Today's quiz as polls
   brief - Today in 60 seconds
   help - What the bot can do
   ```

5. Message the bot `/today`. `WEB_URL` in `edge/wrangler.toml` sets the site the story links point to.

Commands work in private chats and, with `/today@yourbot`, in groups.

## Postpaper Teams (Slack and Discord)

1. Set `TEAM_POSTS=true` on Render (so the signup form works) and as the GitHub repository variable `TEAM_POSTS` (so the daily send posts).
2. A team opens `/teams` on the site, pastes the incoming-webhook address of a Slack or Discord channel and picks an edition. A test message appears in the channel at once. To make a webhook, Slack: api.slack.com/apps, Incoming Webhooks; Discord: channel settings, Integrations, Webhooks.
3. The next **crawl** run started with `send_mail` (the Worker's 06:15 IST dispatch, or the box ticked on a manual run) posts the edition to every connected channel, once a day. Scheduled runs do not post. Each post ends with a "stop these posts" link.
4. To check by hand without posting: `go run ./cmd/senddigest -dry-run` with `TEAM_POSTS=true` prints what each channel would get.
5. To remove a team yourself: `delete from team_hooks where id = ...;` in Neon (the address is never shown again, so use the id).

