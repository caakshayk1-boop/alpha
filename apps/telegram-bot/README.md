# Telegram bot (owner only)

One free Cloudflare Worker (`askakshay-telegram`). It answers only your chat, reads the feeds the active sites already publish, keeps your notes, the stories already sent and the last brief's snapshot in a Durable Object, and sends **three briefs a weekday in Malaysia time**. It places no orders.

## The three briefs (Mon-Fri, Malaysia time)

| Brief | Time | India | Job |
|---|---|---|---|
| Morning plan | 08:00 | 05:30, closed | What changed overnight, last close, gate, why hub alerts are on or off |
| Open check | 12:00 | 09:30, 15 min after the open | Nifty, Bank Nifty, VIX against yesterday's close, signals since the morning |
| Close scorecard | 18:30 | 16:00, 30 min after the 15:30 close | Close, money flow (below), Tripwire paper picks, Rulebook paper book, Alpha record |
| Weekly review | Saturday 09:00 | | Last 7 days: Tripwire picks and closes (winners, R, reasons), Rulebook equity change, Alpha gate days and record |

The header is the send time, not a claim that every source updated. Each line shows its own date. Current gates and comparable book snapshots are summarized; a stale gate is named but does not say “no signals.” Then up to five new stories and the three active site links.

| Site | Read from | Shown |
|---|---|---|
| Alpha (hub) | `alpha.askakshay.com/signals.json` | gate, open signals, record, whether hub alerts are on |
| Indices | [NSE daily files](https://nsearchives.nseindia.com/content/indices/ind_close_all_01122026.csv) and Tripwire delayed pulse | NSE published close when available, otherwise a dated delayed print; a move needs the exact prior NSE session close |
| Tripwire | `tripwire.askakshay.com/api/ledger`, `/api/news` | selected engine book: open, awaiting, closed, and modelled open R where covered |
| Rulebook (lockedfree) | `ledger.json` on `main` in GitHub | unique open and closed positions; equity = seed + reconciled total P&L |
| Alpha market data | hub `data/pulse.json` | one breadth (weekly returns) and separate large-/mid-cap daily sector medians |

- **Holidays and quiet days:** the Tripwire feed carries the time of its last tick. If that is not today (India), the brief says there is no trading data yet. A quiet day with nothing changed is one line.
- **News:** from Tripwire's `/api/news`, at most 5 per brief, never a story twice (14-day memory). A story about a company in your Alpha signals or Tripwire's open picks is ranked up and marked ★. At most 2 stories per company. Links longer than 300 characters are dropped (the headline stays) so a message never breaks Telegram's limit.
- **A dead source** is named in the brief (`Source unavailable: Tripwire`) and the rest still sends.
- **Retry:** each slot is open for 60 minutes. If Telegram rejects the send the slot is released and the next 5-minute tick tries again. A slot can never send twice.
- **Paper only.** Tripwire and Rulebook are paper books. Every figure carries its "as of" date; missing values are `n/a`, never zero.

## Commands

| Command | Reads |
|---|---|
| `/morning`, `/open`, `/close`, `/weekly` | the same briefs on demand (does not move the "since last brief" comparison point) |
| `/watch`, `/unwatch`, `/watchlist` | your watchlist |
| `/remind`, `/reminders`, `/unremind N` | one-time reminders |
| `/news` | top 10 stories you have not been sent yet |
| `/pulse` | Tripwire `api/pulse` |
| `/signals` | Alpha `signals.json` |
| `/tripwire` | Tripwire `api/ledger` |
| `/rulebook` | lockedfree `ledger.json` from `main` on GitHub |
| `/stock SYMBOL` | full brief from Tripwire (`api/tick`, `api/bars`, `api/rsi`, `api/ledger`, `api/news`): price, 127-session range and trend, RSI, the stock's paper-ledger picks, last 7 days of news, plus one fundamentals line from the Alpha hub. NSE ticker only (`/stock INFY`) |
| `/digest` | pulse + signals + tripwire + rulebook |
| `/note TEXT`, `/notes`, `/del N` | your notes |

## Alerts between the briefs

The Worker wakes every 5 minutes (one cron, `*/5 * * * *`). Each tick: a brief if one is due, reminders that are due, then alert checks. All alerts of one check go out as one message; at most 6 alert messages an hour; **quiet 23:00 to 07:30 Malaysia time** (held, then sent at 07:30). The first check only records a baseline and says nothing. Snapshots are saved after the message goes out, so a failed send is retried.

| Alert | Fires when |
|---|---|
| Tripwire ledger | a new engine observation, Target 1 hit or resolved observation (with the reason, % and R). These are research observations, not selected paper trades. A large observation batch is summarized. |
| Alpha | the gate flips, or a signal opens or closes. Adds a note when the hub says its own alerts are off. |
| Watchlist (`/watch INFY TCS`, max 15) | a move of 3% or more from the previous close, or daily RSI 14 crossing 70 or 30 (exchange sessions only; price uses a fresh delayed print and a dated previous close; RSI compares two consecutive completed sessions), or a new story naming the stock published after you added it (checked every 15 minutes, never a repeat). |

`/unwatch SYMBOL`, `/watchlist`. Reminders: `/remind 18:00 text`, `/remind tomorrow 08:30 text`, `/remind 2026-11-25 09:00 text` (Malaysia time; a time already past today means tomorrow), `/reminders`, `/unremind N`. A reminder stays queued if Telegram refuses it.

**Money flow** in the 18:30 brief: NSE provisional combined FII/FPI and DII net, in ₹ crore, only when both amounts are dated to the expected NSE session. An older source contributes its date, not its amounts. The macro line shows delayed levels with source dates, not percentages based on unverified reference prices.

Times come from `NEWS_TZ` in `wrangler.telegram.jsonc` (`Asia/Kuala_Lumpur`). The slots themselves (08:00, 12:00, 18:30) are in `briefs.js`.

## Step by step

**1. Make the bot** (Telegram app)
1. Search for **@BotFather**, send `/newbot`, choose a name and a username ending in `bot`.
2. Copy the token it gives you. Treat it like a password.

**2. Get your chat ID**
1. Open your new bot and send it any message.
2. In a browser open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy the number at `message` → `chat` → `id`.

**3. Make a webhook secret**
```bash
openssl rand -hex 24
```
Keep the output; it is your `WEBHOOK_SECRET`.

**4. Log in to Cloudflare** (once; skip if `wrangler` is already logged in)
```bash
npx wrangler login
```

**5. Deploy** (run from the repo root, on the branch that has this bot)
```bash
npx wrangler deploy --config wrangler.telegram.jsonc
```
It prints an address like `https://askakshay-telegram.<your-subdomain>.workers.dev`. Copy it.

**6. Set the three secrets** (wrangler asks you to paste each value; nothing goes into a file)
```bash
npx wrangler secret put BOT_TOKEN --config wrangler.telegram.jsonc
```
```bash
npx wrangler secret put OWNER_CHAT_ID --config wrangler.telegram.jsonc
```
```bash
npx wrangler secret put WEBHOOK_SECRET --config wrangler.telegram.jsonc
```

**7. Connect Telegram to the Worker**
```bash
curl -s "https://api.telegram.org/bot<TOKEN>/setWebhook" --data-urlencode "url=https://askakshay-telegram.<your-subdomain>.workers.dev/telegram" --data-urlencode "secret_token=<WEBHOOK_SECRET>"
```
You should see `"ok":true`.

**8. Test**
1. Send `/help` to the bot. You should get the command list.
2. Send `/news`. You should get up to 10 stories. Send `/news` again straight away: it must not repeat any of them.
3. If nothing comes back: `npx wrangler tail --config wrangler.telegram.jsonc` shows live errors; `https://api.telegram.org/bot<TOKEN>/getWebhookInfo` shows Telegram's last delivery error.

**9. Check the schedule.** Send `/morning`, `/open` and `/close` now to see all three. The first automatic brief is the next weekday 08:00, 12:00 or 18:30 Malaysia time. The first one has nothing to compare with and says so.

## Safety

- Requests without the right `x-telegram-bot-api-secret-token` get 403.
- Messages from any chat other than `OWNER_CHAT_ID` get no reply.
- Missing data is shown as `n/a`, never as zero.
- Links are only added when they start with `http` or `https`.

## Test

```bash
node --test apps/telegram-bot/tests/*.test.mjs
```

## Preview without sending

Run `node apps/telegram-bot/preview-close.mjs feeds.json 2026-12-02T10:30:00Z`. The JSON object may contain `pulse`, `signals`, `ledger` (Tripwire's wrapped response), `rulebook`, `hubPulse`, `fiidii`, `nseFlows`, and `indexArchives` (an object keyed by NSE session with NIFTY/BANKNIFTY/VIX closing values), or `indexCsv` (session → raw NSE CSV). This reads only the local file, writes a preview to stdout, and never calls Telegram or changes the comparison cache.

## Not done on purpose

No CI or auto-deploy workflow: this deploys by hand with your own Cloudflare login, so it cannot disturb Alphavision, Tripwire, ApexPro or lockedfree.
