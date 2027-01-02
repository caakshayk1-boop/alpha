# NewsX
Public, no sign-in. A secure HTTP-only cookie identifies each browser. Existing valid sessions keep their prior data. Clearing cookies creates a fresh profile. The newsx-app branch deploys this directory through GitHub Actions. Run npm ci, npm test and npm run build.

The ten-minute Durable Object alarm checks current publisher RSS and dispatches at most one eligible Web Push per run. Quiet hours and the daily cap apply. The device subscription is per profile. Source count measures publishers, not editorial independence. Compare linked headlines for framing. Gulf links open targeted vacancy searches. AI processing uses Workers AI or an optional ANTHROPIC_API_KEY Worker secret. Reading progress and the choice of cards or list stay on this device. Bookmarks remain in the private store. Availability depends on feeds, quota and provider health. Without AI, publisher excerpts remain visible.

## Shorts
Today is a deck of 25 stories, one per screen: a picture or the headline's key number, a plain headline, a short of up to 50 words, why it matters or what to do, and the source. The same short appears in the list, Explore, search and the story sheet.

The ten-minute check writes up to 10 shorts from the publishers' text, top of the deck first, and 600 a day spread over the hours (`allowance` in `service.mjs`). Gemma 4 26B costs about 5 neurons a short, so the limit is about a third of the free 10,000 a day. A short with a number that is not in the source text is thrown away and the publisher's own text stays. A story with only a headline says so and links to the report. `edition.mjs` picks the order and spaces out topics and repeated subjects.

Pictures load from the publishers' own feeds without a referrer; `sized` in `feed.mjs` asks each site for a phone-sized version. A "why" that only repeats the summary is dropped. Settings can switch them off. The page is Preact; `site.mjs` names each file by its content, so a returning reader downloads only what changed.

## Audio
Listen streams synthetic English speech from Deepgram Aura 2 via the existing Workers AI binding. Only current or bookmarked stories can be requested. The service caches the last 100 MP3 clips in SQLite and limits new renders to 35 per IP and 70 across the app per clock hour. Cache hits do not use a render slot. No browser speech fallback. The player remembers speed and voice locally. Narration requests consume Workers AI capacity.

## Decisions
`signal.mjs` holds the rules the server, alerts and page share. Every story gets a call: **Act** (a date, a rule or travel change, or an AI next step, with more than one unconfirmed report), **Watch** (still open, could move costs, or on the watchlist) or **Know**. The evidence meter counts publishers and whether one was read at source. Headlines that cite different percentages are flagged. The short adds why it matters, one next step and a suggested call; it can never raise a story above its evidence, nor lower one whose headline carries a date or cancellation. Steps that only say to keep reading are dropped. Raise `BRIEF` in `service.mjs` after changing the instructions. When a publisher's feed refuses a request, a search limited to that publisher stands in, and Settings says so.

Scores run 0 to 100: age, sourcing and publisher count set the base, each More or Less step moves a topic by 5%, and a watchlist match adds a quarter. Up to 12 watchlist terms match whole words. The Desk keeps up to 60 open actions with a due date and a note. "New" means since the page was last put away for half an hour or more, kept on this device.

The service worker keeps the app shell and the last edition for offline reading. Desktop keys: J and K move, A adds to the desk, B bookmarks, O opens, / searches.

## Local preview
`npm run dev` builds the Worker and runs it on port 8790 with sample stories and sample AI answers. `NO_AI=1` shows the page without AI.
