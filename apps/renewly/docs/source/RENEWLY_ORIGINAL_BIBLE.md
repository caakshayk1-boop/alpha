# RENEWLY GLOBAL APP BIBLE

### The Complete A-to-Z Master Manual for Building, Launching and Scaling Renewly Worldwide

**Product:** Renewly — Household Admin Autopilot
**North Star:** *Renewly exists to stop people losing money to dates they forgot.*

---

## How to use this book

This is a working manual, not a whitepaper. It assumes you are one person with Claude Code, some
evenings, and no engineering team. It is written to be read once cover to cover, then used as a
reference you return to at each stage.

Each part is self-contained. Each chapter ends with either a checklist, a decision, or a piece of
code you can use directly. Where a chapter demands a judgement call, the book makes the call and
tells you why — you can disagree, but you won't be left guessing.

**The structure:**

| Part | What it covers | When you read it |
|---|---|---|
| I | Foundations — the problem, the market, the thesis | Before you write anything |
| II | Validation — proving people want this | Week 0 |
| III | Product design — every screen, every state, every word | Before Sprint 1 |
| IV | Architecture — the system, the data model, the contracts | Before Sprint 1 |
| V | The date engine — the hardest and most important code | Sprint 3 |
| VI | Going global — i18n, currency, country packs | Sprint 4 |
| VII | The AI layer — extraction, cost control, fallbacks | Sprint 5 |
| VIII | Notifications — the actual product surface | Sprint 3 onward |
| IX | Security, privacy and law | Continuously |
| X | Working with Claude Code — prompts, sprints, review | Every day |
| XI | Testing, QA and release engineering | Sprint 2 onward |
| XII | Launch, growth, money and operations | Week 4 onward |
| XIII | Scale, expansion and what comes after | Month 6+ |
| — | Appendices: prompts, schemas, checklists, glossary | Reference |

**The one rule that governs everything in this book:** the product's entire promise is being
*correct about a date*. Every architectural decision, every test, every design choice serves that.
When in doubt, choose the boring option that is more likely to be right in three years.

---
---

# PART I — FOUNDATIONS

---

## Chapter 1 — The problem, precisely stated

Most productivity software solves a *feeling*: disorganisation, overwhelm, lack of control. Feelings
are hard to price and easy to abandon. Renewly solves a *loss*: money that leaves your account
because a date passed without you noticing.

Consider a typical adult household. Somewhere in it are:

- One to three vehicle insurance policies, each with a fixed annual expiry
- Vehicle tax, registration or inspection, on a separate cycle
- Home or contents insurance
- Health and life insurance, sometimes several policies
- Travel insurance bought per trip and forgotten
- One to five passports, each 5–10 years, each with a renewal lead time
- Driving licences
- Visas, residence permits, work permits
- Professional memberships and certifications with CPD deadlines
- Eight to twenty digital subscriptions, most on annual auto-renew
- Gym, club and association memberships
- Warranties on six to fifteen appliances and devices
- Service intervals: car, aircon, boiler, water filter, dental, optical
- Tenancy agreements and their notice periods
- Utility contracts with fixed-rate end dates
- Domain names and hosting
- Tax filing deadlines

That is thirty to sixty dated obligations. Not one of them lives in a single place. They live in
the email archive, the glovebox, the filing drawer, the provider's app, and — most often — in one
person's memory.

### What failure actually costs

The loss is rarely the headline item. It is the second-order cost:

| Missed thing | Direct cost | Second-order cost |
|---|---|---|
| Insurance renewal lapses | Re-quote at a worse rate | Coverage gap; a claim during the gap is catastrophic |
| Auto-renew subscription | One period's fee | Repeats silently for years |
| Vehicle tax | Fine | Vehicle not legally drivable; towing; escalating penalties |
| Warranty expiry | Full repair cost | Replace instead of repair |
| Passport | Expedite fee | Cancelled travel, forfeited bookings |
| Fixed-rate utility contract ends | Rolls to standard variable rate | Months of overpayment before noticed |
| Notice period on tenancy | Extra month's rent | Forced to stay or pay double |

The pattern: **the cost of a miss is 5–50× the cost of the prevention.** That asymmetry is the
entire commercial basis of the product.

### Why existing tools don't cover it

- **Calendar.** You can put a renewal in it. Nobody does, because entering it requires knowing the
  date, and knowing the date requires finding the document. The calendar has no concept of an
  amount, a document, a policy number, or a renewal cycle. And a calendar event at 9am on a Tuesday
  ten months from now is invisible today.
- **To-do apps.** Optimised for this week. A task due in 300 days is functionally deleted.
- **Notes.** No reminders. Goes stale within a quarter.
- **Spreadsheets.** This is the actual incumbent. People who are organised about this keep a sheet.
  It works, it has no reminders, and it dies when they change laptops. **Your real competitor is a
  spreadsheet plus anxiety.**
- **Provider apps.** Each one knows about its own renewal and has every incentive to renew you
  quietly rather than warn you. There is no neutral aggregator.
- **Bank/spend apps.** They see the charge *after* it happens. That is detection, not prevention.

### The precise statement

> **Renewly is the single neutral record of every dated obligation in a household, which warns the
> owner early enough to act, with the document in hand.**

Three load-bearing words:

- **Single** — the value is consolidation. Twelve apps each knowing one date is the current,
  failing state.
- **Neutral** — you do not sell them the renewal. You are on the user's side. This is a defensible
  position that no provider can occupy.
- **Early enough to act** — a reminder the day before is a notification. Thirty days before is a
  decision window in which they can shop, switch, or cancel.

### Checklist — Chapter 1

- [ ] You can state the problem in one sentence without using the word "organise"
- [ ] You can name five specific obligations in your own life that fit the model
- [ ] You have calculated, for yourself, the cost of your last missed date
- [ ] You accept that your competitor is a spreadsheet, not another app

---

## Chapter 2 — Who this is for

Vague targeting kills small apps. "Everyone with bills" is not a market you can reach.

### Primary persona — The Household Operator

In almost every household one person carries the admin load. They are not necessarily the higher
earner. They are the person who knows when the car insurance is due.

- Age 28–55, owns or rents a home, usually owns a vehicle
- Manages obligations for 1–4 people including dependants
- Has been burned at least once, memorably, and can tell you the amount
- Already has a partial system — a spreadsheet, a label in Gmail, a physical folder
- Pays for at least two productivity or utility subscriptions already
- Motivation is not efficiency. It is **not being the person who let it lapse.**

They will pay. They are already paying in stress.

### Secondary personas

**The Expat / Mobile Professional.** Visas, permits, two countries of obligations, documents that
must be produced on demand at a border. Highest-pain segment in the entire market and the most
underserved. Their failure mode is not a fine, it is deportation or a cancelled contract. If you
want one wedge segment for launch, this is a strong candidate.

**The Small Landlord.** Two to five properties, each with insurance, safety certificates, tenancy
dates, notice periods, and legally mandated inspections. Currently on a spreadsheet. Regulatory
consequences for misses. Will pay more than a consumer.

**The Newly Independent.** Just moved out, first car, first policy, has never done this before and
does not yet know what they are supposed to track. Low willingness to pay now, high lifetime value,
and the country-pack starter list is genuinely educational for them.

**The Freelancer / Sole Trader.** Professional insurance, certifications, tax deadlines, domain and
software renewals, equipment warranties. Blends personal and business, which no business tool
serves well.

### Anti-personas — who this is not for

- **The chronically disorganised who want to be fixed.** They will not enter their items. The app
  requires a small amount of setup effort and returns value later. That trade is invisible to
  someone seeking immediate relief.
- **Businesses with compliance obligations.** They need audit trails, multi-user permissions, and
  regulatory certification. That is a different, heavier product.
- **People who want spend tracking.** Adjacent, tempting, and a completely different product with a
  different core loop. Refuse this.

### The segmentation decision

Do **not** launch as "for everyone." Launch as one of:

1. **Car owners** — the most universal, most expensive, most date-driven obligation on earth
2. **Expats** — highest pain, clearest communities, willing to pay most
3. **Small landlords** — highest willingness to pay, regulatory forcing function

Pick one. The product is identical; the marketing, the starter items and the language are not. You
can broaden later — the code already supports it.

**Recommendation: car owners for the mass market, expats for the wedge.** Car owners give you
volume and universal comprehension. Expats give you fanatical early users who will tolerate a rough
v1 because nothing else solves their problem.

### Checklist — Chapter 2

- [ ] One primary segment chosen and written down
- [ ] You can name three online places that segment congregates
- [ ] You know the single obligation that segment fears missing most
- [ ] You have written the anti-persona list and accepted it

---

## Chapter 3 — The market and the competition

### Honest market sizing

Do not do top-down sizing ("2 billion adults × $20 = huge"). It tells you nothing. Do bottom-up:

```
Reachable users in launch market segment       ~500,000
× realistic install rate from your channels        2%      =  10,000 installs
× activation (adds 5+ items)                      40%      =   4,000 active
× free→paid conversion                             6%      =     240 paying
× annual price equivalent                        ~$40      =  $9,600 ARR
```

That is year one on modest assumptions with one founder. It is not a venture outcome. It **is** a
real business that compounds, because year two starts with 240 renewing customers and a product
that costs cents per user to run.

The honest framing: this is a **high-margin, low-churn, slow-compounding software business**, not a
rocket. If you want a rocket, build something else. If you want something that pays for itself in
months and grows for years, this shape is excellent.

### The competitive landscape, category by category

**Direct — subscription trackers.** Several exist. They are narrow: they track recurring digital
subscriptions only, often via bank connection. They do not handle insurance, passports, warranties
or vehicle tax. They are also increasingly commoditised by banking apps.

*Your edge:* you are not about subscriptions. Subscriptions are one category among fifteen. Do not
position against them or you inherit their ceiling.

**Direct — warranty trackers.** Exist, mostly poor, usually receipt-scanning apps with a warranty
feature bolted on. High abandonment.

*Your edge:* warranties alone aren't enough to build a habit. Bundled with insurance and vehicle
tax, the app gets opened.

**Adjacent — password/document vaults.** They store documents. They do not understand dates.

*Your edge:* the date engine. But note the overlap — document storage is the feature most likely to
make a vault company move into your space. Your defence is that dates, cycles and reminders are the
hard part, not storage.

**Adjacent — banking and fintech apps.** They see charges after the fact and increasingly show
"upcoming subscriptions."

*Your edge:* they are post-hoc and payment-bound. They cannot see a passport expiry, a warranty, or
an uninsured lapse. And they will never be neutral about products they also sell.

**Adjacent — insurance aggregators.** They will remind you about your renewal, because they want to
sell you a policy.

*Your edge:* neutrality, and coverage beyond insurance. Note this is also a **partnership and
acquisition path** later — an aggregator would value a database of people with known renewal dates
very highly. Be careful: the moment you monetise that, you stop being neutral. Decide early.

**The incumbent — spreadsheets.** Free, flexible, universal, and used by exactly the people most
likely to pay you. They fail on reminders, mobile access, and documents.

*Your edge:* the notification. Never forget you are selling the reminder, not the list.

### How to do competitive research properly

Spend six focused hours. Produce a spreadsheet with a row per competitor:

| Column | What to record |
|---|---|
| Name, platform, markets | Where they operate |
| Positioning line | Their exact headline copy |
| Pricing and tiers | Including annual and regional pricing |
| Categories covered | Which obligation types |
| Capture methods | Manual, email, bank link, OCR |
| Reminder model | Fixed? Configurable? |
| Rating + review count | Momentum proxy |
| Top 5 complaints | **The most valuable column** |
| Top 5 praises | What to preserve |
| Last update | Is it maintained? |

Read **100 negative reviews and 100 positive ones** across the set. Tag every complaint. Patterns
emerge fast, and they are usually: wrong reminders, data loss, sync failure, paywall resentment,
and "too complicated." Every one of those is an architectural instruction for you.

### Your structural advantages

1. **Breadth without complexity.** One object type — a dated obligation — covers every category.
   Competitors built category-specific products and cannot generalise without a rewrite.
2. **No integrations required.** No bank APIs, no provider partnerships, no regulatory approval. You
   can ship globally without asking anyone's permission. This is rarer and more valuable than it sounds.
3. **Cost structure.** 90% deterministic code means you survive on small revenue where an
   AI-heavy competitor cannot.
4. **Neutrality.** You will never be owned by an insurer or a bank, so you can tell the user to
   cancel something. That is the trust asset.
5. **Compounding data, not extractive data.** Every correction makes extraction better, with no
   privacy trade.

### Checklist — Chapter 3

- [ ] Bottom-up model built with your own numbers
- [ ] Competitor sheet complete, 10+ rows
- [ ] 200 reviews read and complaints tagged
- [ ] Top 5 complaint patterns written as product requirements
- [ ] Decision recorded: will you ever monetise renewal leads? (Recommended answer: no)

---

## Chapter 4 — The thesis and the principles

Everything downstream flows from these. Pin them to the README and re-read them whenever you're
tempted by a feature.

### The thesis

> Every household carries dozens of dated financial obligations. Missing one costs far more than
> preventing it. No neutral, consolidated, cross-category record exists. A simple app that is
> *reliably correct about dates* and *warns early enough to act* solves a real, recurring,
> universal problem at a cost structure that supports a small, durable, global business.

### The twelve principles

**1. Correctness about dates is the product.** Every other feature is packaging. A single wrong
date does more damage than ten missing features.

**2. The notification is the product surface.** Most users, most days, get value without opening
the app. Optimise the lock screen, not the dashboard.

**3. Deterministic code decides; AI only interprets.** Code owns dates, cycles, arithmetic,
scheduling. AI reads messy text. The boundary never moves.

**4. The user confirms before anything is saved.** No automatic writes from extraction, ever. This
makes AI errors cost two seconds instead of a missed renewal.

**5. Degraded is acceptable; broken is not.** Every AI path has a deterministic fallback. Model
down means manual entry, not a dead app.

**6. One object type.** An item with a date, an amount and a cycle. Resist per-category schemas.
Generality is what lets you cover fifteen categories with one codebase.

**7. Global from the first commit.** i18n, minor-unit currency, UTC + IANA timezone. Retrofitting
internationalisation is a rewrite.

**8. Configuration, not forks.** A new country is a JSON file. If adding a market requires touching
logic, the design is wrong.

**9. Privacy is a feature you show, not fine print you hide.** You hold passport dates and policy
numbers. Say plainly what you store and let them delete it in one tap.

**10. Reduce notifications, don't add to them.** Quiet hours, one digest per day maximum,
per-item control. An app that nags gets muted, and a muted app is dead.

**11. Two tiers, forever.** One free, one paid. Pricing pages with five columns are a confession
that you don't know who you're for.

**12. Boring beats clever.** This code must be right in five years, maintained by one person. Choose
the dull, obvious implementation every time.

### The feature gate

Every proposed feature faces one question:

> **Does this prevent a missed date, or does it just give the user something else to maintain?**

If the latter — kill it. Write it in a `NOT_BUILDING.md` file with the date and the reason. That
file is as important as the roadmap; it is the record of your discipline, and re-reading it will
save you months.

### What you are explicitly not building

Bank or card integration · automatic payments · renewing on the user's behalf · price comparison or
broking · budgeting or expense analytics · receipt-level spend analysis · team or business accounts ·
desktop app · chatbot interface · social or sharing feeds · document editing · tax or legal advice ·
a web dashboard in v1 · habit tracking · calendar replacement.

Several are good businesses. None are this business, yet.

### Checklist — Part I

- [ ] Problem stated in one sentence
- [ ] Segment chosen
- [ ] Competitive sheet complete, reviews mined
- [ ] Bottom-up model built
- [ ] Twelve principles copied into README.md
- [ ] `NOT_BUILDING.md` created with the initial list
- [ ] Feature gate memorised

---
---
# PART II — VALIDATION

---

## Chapter 5 — Why validation matters more now, not less

Claude Code has collapsed the cost of building software. That sounds like an argument for building
first and asking later. It is the opposite.

When building took six months, the market did the filtering for you — only committed people shipped.
Now anyone can ship a polished, useless app in a weekend. The scarce resource has moved from
*construction* to *attention*. Attention is not cheaper than it was; it is more expensive.

So the risk profile has inverted. You are no longer likely to fail because you can't build it. You
are overwhelmingly likely to fail because you built the wrong thing beautifully, or built the right
thing and nobody found out.

**Week 0 is not optional. It is the highest-leverage week of the project.**

### What validation is and is not

Validation is not asking "would you use this?" People are generous and will say yes. Validation is
observing behaviour that costs the respondent something — time, attention, an email address,
a payment detail, an hour of their day.

The hierarchy of evidence, weakest to strongest:

1. "That sounds useful" — worthless
2. "I'd definitely use that" — worthless
3. Gives email for early access — weak but real
4. Describes an unprompted specific past failure and its cost — **strong**
5. Shows you their current spreadsheet unprompted — **very strong**
6. Uses a rough prototype twice in one week — **very strong**
7. Pays, or commits to pay — strongest

Aim for 4, 5 and 6 in week zero. Do not chase 7 prematurely — taking money for something that
doesn't exist creates an obligation and a refund liability you don't need.

---

## Chapter 6 — The interview protocol

Ten to fifteen conversations, 20–30 minutes each. This is the single most valuable activity in the
entire project and it is the one most people skip.

### Rules

1. **Do not pitch.** The moment you describe your app, the interview is over — they will now tell
   you about your idea rather than about their life. If they ask what you're building, say "I'm
   researching how people handle household admin; I'll show you after."
2. **Ask about the past, never the future.** "Would you use…" predicts nothing. "Tell me about the
   last time…" is evidence.
3. **Chase specifics.** Amounts, dates, providers, what they did next. Vague answers mean the pain
   isn't real or you haven't found it yet.
4. **Sit in silence.** The useful sentence comes after the pause.
5. **Record, with permission.** You will miss the good bits otherwise.

### The question sequence

**Opening — establish context**
1. Walk me through everything in your life that has a renewal or expiry date.
2. Which of those did you have to think about in the last month?
3. Where does that information actually live right now?

**The critical section — find the pain**
4. Tell me about the last time you missed one. What happened?
5. What did it cost you? (Push for a number. Push again.)
6. How did you find out you'd missed it?
7. What did you do immediately afterwards to stop it happening again?
8. Did that thing you set up still work three months later?

Question 8 is the one that matters most. Almost everyone builds a system after a miss. Almost every
system decays. The decay is your opening.

**Current behaviour**
9. Show me your spreadsheet / folder / calendar. (Ask to see it. This is the highest-signal moment
   in the interview.)
10. How do you get reminded about things today?
11. What do you do when a reminder arrives at a bad moment?
12. When something renews automatically, how do you find out?

**Willingness and boundaries**
13. Have you ever paid for software to manage personal admin? Which, and why did you stop?
14. If something did this for you, what would have to be true for you to trust it with your
    passport details and insurance documents?
15. What would make you delete it within a week?

Question 15 is your roadmap of failure modes, delivered free.

**Close**
16. Who else should I talk to about this?

### Reading the results

You are looking for three signals:

- **A named, costed, remembered failure.** If most people can't recall one, either your segment is
  wrong or the problem is weaker than you think. Stop and reconsider.
- **A decayed system.** Almost everyone has built something and let it rot. This is your wedge.
- **Unprompted category mentions.** Note every obligation type mentioned without prompting. That
  list, ranked by frequency, becomes your country-pack starter items and your onboarding order.

**The kill criterion:** if fewer than 6 of 15 people can describe a specific missed date with a
cost attached, do not build this. Find a different problem. Write that number down before you
start interviewing, so you can't move the goalposts afterwards.

### Recording the output

One spreadsheet. One row per person. Columns: segment, obligations named, missed item, cost,
current system, system age, decay reason, trust conditions, deletion triggers, would-pay signal,
referral given. At fifteen rows the patterns are obvious.

---

## Chapter 7 — The landing page

Build it in a day. Its job is not to explain the app. Its job is to make a specific person say
"that's me" and hand over an email address.

### Structure

**Headline — name the loss, not the feature.**
> The renewals you forget are costing you more than you think.

Not "Track your renewals." Not "Your life admin, organised." Those describe the tool. The headline
must describe the user's situation.

**Subheadline — the mechanism, in one breath.**
> Renewly keeps every insurance policy, warranty, licence and subscription in one place, and warns
> you 30 days before each one — with the document attached.

**The proof block — make it concrete.** A list of real obligations with real dates, styled exactly
like the app's list screen. People should be able to scan it and mentally tick off their own.

**The cost block — three lines of arithmetic.**
> Lapsed policy re-quote: typically 15–40% more
> Missed vehicle tax: a fine, plus a vehicle you can't legally drive
> One forgotten annual subscription: five years before anyone notices

**The objection block — answer the three real questions.**
- *Do I have to connect my bank?* No. Renewly never touches your accounts.
- *What do you do with my documents?* Encrypted, stored in your region, deleted in one tap.
- *Will it spam me?* One digest a day, maximum. Quiet hours by default. You control every item.

**The CTA — one, repeated twice.**
> Get early access

Nothing else. No pricing page, no feature grid, no blog, no About.

### What to measure

- Visitors → email conversion. Below 5% means the headline is wrong, not the design.
- Scroll depth to the cost block.
- **Which headline variant wins.** Run at least three. The difference between headline framings is
  routinely 3×, which dwarfs any other optimisation you can make at this stage.

### The pre-launch list

Every signup gets one email immediately: a thank-you, one question ("what's the one renewal you're
most worried about forgetting?"), and nothing else. The replies are free research and the reply
rate is a better signal than the signup count.

Do not email them again until you have something to show. A list you burned before launch is worse
than no list.

---

## Chapter 8 — The prototype test

Before Claude Code touches the app, test the core interaction with the cheapest possible artefact.

### The fake-back-end test

Build a single web page. Nothing more.

1. User enters 5–10 obligations with rough dates. Free text is fine.
2. You show them, within a minute, a formatted list grouped by urgency, with the amounts and the
   reminder schedule laid out.
3. You ask: "Do you want me to email you before each of these?"
4. If yes, you actually do it — **by hand**, from your own inbox, for four weeks.

This is the concierge test. It proves the value proposition with zero infrastructure. Fifty users
and four weeks of manual emails will teach you more than three months of building:

- How many items does a real person actually enter? (You'll be surprised how few, and how slowly.)
- Which categories dominate?
- How do they phrase dates? (This directly informs your parsing.)
- Do they open the reminders? Do they reply? Do they act?
- What do they ask you for that you didn't anticipate?

### The 50-tester recruitment

You onboard each one personally. Do not automate this. Message them individually, walk them
through entering their first items, watch where they hesitate.

Where to find them, in order of quality:
1. Your own network — fastest, most honest, most biased
2. The segment's online communities — expat forums, car ownership groups, landlord associations
3. Local: the school WhatsApp group, the office, the neighbourhood board
4. Small paid tests only if the organic channels dry up

Fifty engaged testers beats five thousand impressions. You need conversation, not volume.

### What you're watching for

| Observation | What it means | What to do |
|---|---|---|
| They enter 2 items and stop | Empty state has no value; onboarding is too slow | Build the starter-item tap list |
| They can't find the date | Documents are the bottleneck, not entry | Prioritise email forwarding |
| They enter a date wrong | Your input needs disambiguation | Locale-aware parsing, explicit confirmation |
| They ask "can I add my partner?" | Sharing demand is real | Note for v2; do not build now |
| They ignore the reminder | Copy or timing is wrong | This is existential — fix before building anything else |
| They forward you a document unprompted | Extraction is the killer feature | Confirms Sprint 5 priority |

### The go / no-go gate

Proceed to code only when all of these are true:

- [ ] ≥6 of 15 interviewees described a specific costed miss
- [ ] ≥50 email signups from a cold-ish audience
- [ ] ≥20 concierge testers entered 5+ items each
- [ ] ≥50% of hand-sent reminders were opened
- [ ] ≥5 testers asked, unprompted, when the real app is coming

If you fail the gate, the answer is almost never "build it anyway." It is: change the segment, change
the headline, or change the problem.

### Checklist — Part II

- [ ] 15 interviews done and coded into a sheet
- [ ] Kill criterion recorded *before* interviewing, and met
- [ ] Landing page live with 3 headline variants
- [ ] 50+ signups
- [ ] Concierge test run for 4 weeks with ≥20 people
- [ ] Go/no-go gate formally passed and dated

---
---

# PART III — PRODUCT DESIGN

---

## Chapter 9 — The design philosophy

The visual language is **high-tech minimalism**: calm, dense where it needs to be, legible under
stress, and entirely free of decoration. The user often opens this app when something has gone
wrong or is about to. It must feel like a well-made instrument, not a lifestyle brand.

### The seven design rules

**1. The list is the app.** There is no dashboard, no chart, no home feed. The first screen is the
answer to the only question the user has: *what's coming?*

**2. Urgency is structural, not chromatic.** Grouping communicates urgency. Use exactly one semantic
colour, for OVERDUE. Resist red/amber/green — traffic-light UIs become noise within a week and fail
for colour-blind users.

**3. Numerals are monospaced.** Dates, amounts and reference numbers must align vertically and be
unambiguously scannable. This single choice does more for perceived quality than any other.

**4. Every screen has one primary action.** If you can't name it, the screen is wrong.

**5. Empty, loading and error states are designed first.** Most users spend their first two minutes
in an empty state. It deserves more design attention than the populated one.

**6. Nothing moves that isn't changing state.** Motion confirms an action. Decorative animation in a
utility app reads as unserious.

**7. Legible at arm's length, one-handed, in sunlight.** The real usage context is standing in a
car park holding a renewal letter.

### The token system

Define once, in `tokens.ts`. Never hardcode a value in a component.

```ts
export const tokens = {
  color: {
    bg:        { base: '#0A0A0B', raised: '#141416', sunken: '#050506' },
    fg:        { primary: '#FAFAFA', secondary: '#A1A1A6', tertiary: '#6E6E73' },
    line:      { hairline: '#232326', strong: '#2E2E32' },
    accent:    { base: '#3B82F6', pressed: '#2563EB', subtle: '#1E3A8A' },
    danger:    { base: '#EF4444', subtle: '#450A0A' },
    // exactly these. no others.
  },
  space:  { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },  // 8pt grid
  radius: { sm: 8, md: 12, full: 999 },
  type: {
    display: { size: 28, weight: '600', tracking: -0.5, leading: 34 },
    title:   { size: 20, weight: '600', tracking: -0.3, leading: 26 },
    body:    { size: 16, weight: '400', tracking: 0,    leading: 24 },
    caption: { size: 13, weight: '400', tracking: 0,    leading: 18 },
    mono:    { size: 15, weight: '500', family: 'JetBrainsMono' },
  },
  motion: { fast: 120, base: 180, slow: 240, easing: 'ease-out' },
} as const;
```

Light mode is a second palette against the same token names. Never a second component.

### Accessibility as acceptance criteria

Not polish. These are pass/fail conditions for every screen:

- Contrast ≥4.5:1 for body text, ≥3:1 for large text and interactive boundaries
- Every interactive element ≥44×44pt
- Every control has an accessibility label and role
- Dynamic type up to 200% without truncation or overlap
- `prefers-reduced-motion` honoured
- RTL layout correct — test with the layout direction forced
- Screen reader announces urgency group membership, not just the item title

---

## Chapter 10 — The screens, in full

Seven screens. The MVP has no others.

### Screen 1 — Onboarding

Three steps. Under ninety seconds. Its only job is to get the user to five items.

**Step 1 — Locale confirmation.** Auto-detect country, currency and timezone from the device.
Show them as a single confirmable line, not three pickers: *"Malaysia · MYR · Kuala Lumpur time —
change"*. One tap to proceed.

**Step 2 — Starter items.** From the country pack, show 8–10 common obligations as tappable chips:
*Car insurance · Road tax · Home insurance · Passport · Driving licence · Streaming · Gym · Phone
contract · Health insurance · Laptop warranty*. The user taps the ones that apply. This is the
single most important screen in the app, because it solves the empty state before it happens.

**Step 3 — Dates.** For each selected item, one question at a time, one field: *"When does your car
insurance expire?"* with a date picker defaulted sensibly. Allow *"I don't know yet"* — this creates
the item in an `incomplete` state with a reminder to find the date. **Never block progress on a
date the user doesn't have to hand.** This is the most common onboarding failure in this category.

**Then — notification permission.** Ask *after* they have items, and show the reason first:
*"We'll warn you 30 days before each of these. That's the whole point."* Permission requested cold,
before value is visible, is permission denied.

Exit state: a populated list with real dates. The user has seen the product work.

### Screen 2 — The List (home)

```
┌──────────────────────────────────────┐
│  Renewly                        ＋   │
│  ─────────────────────────────────── │
│                                      │
│  OVERDUE                             │
│  Home insurance                      │
│  expired 3 days ago                  │
│  [Renewed]  [Snooze]                 │
│                                      │
│  NEXT 30 DAYS                        │
│  Car insurance      1,840   14 Oct   │
│  Streaming             55   18 Oct   │
│  Road tax              90   29 Oct   │
│                                      │
│  NEXT 90 DAYS                        │
│  Laptop warranty            02 Dec   │
│  Dental check-up            15 Dec   │
│                                      │
│  LATER                               │
│  Passport                 Mar 2029   │
│  Driving licence          Aug 2030   │
│                                      │
└──────────────────────────────────────┘
```

Rules:
- Four groups only: OVERDUE, NEXT 30 DAYS, NEXT 90 DAYS, LATER. Empty groups are hidden entirely.
- Within a group, sorted by date ascending. Never by amount, category or name.
- Row = title, amount (monospace, right-aligned), date (monospace). Nothing else.
- OVERDUE rows are expanded with inline actions. Everything else is a single line.
- Pull to refresh. Search in the header only when item count >15.
- **Renders fully offline from local cache.** This is non-negotiable — the list must appear
  instantly on cold start with no network.

**Empty state** (should be rare after onboarding): the starter chips again, plus the forwarding
address. Never an illustration and a cheerful sentence.

### Screen 3 — Add item

One screen, six fields, under fifteen seconds:

| Field | Behaviour |
|---|---|
| Title | Free text, autocomplete from country pack |
| Expiry date | Date picker, locale-formatted, relative hint below ("in 11 months") |
| Amount | Optional. Numeric keypad. Currency prefilled from profile, changeable |
| Category | Chips, from country pack, single select, optional |
| Renewal cycle | None / Monthly / Quarterly / Annual / Biennial / Custom |
| Reminders | Defaults from category shown as chips (30 · 7 · 1), editable |

Everything except title and date is optional and collapsed behind "More" by default. The fastest
path to a saved item is two fields.

### Screen 4 — Item detail

Top: title, category, status. Then a clear countdown line: *"Expires in 17 days — 14 October 2026."*
Then amount, provider, reference number (monospace, tappable to copy), the stored document
(tap to view, held behind a signed URL), and reminder schedule.

Primary action: **[Mark renewed]** — rolls the date forward by the cycle, writes an `item_event`,
and reschedules every reminder. Secondary: Edit, Snooze, Delete.

Below: a history strip. *Renewed 14 Oct 2025 · Renewed 14 Oct 2024.* This is where the app starts to
feel valuable over time, and it costs almost nothing to build.

### Screen 5 — Capture

Three entry points on one screen:

1. **Your forwarding address**, displayed large and monospaced, with a copy button and a one-line
   explanation: *"Forward any renewal notice here and we'll read the date off it."*
2. **Take a photo** — camera, for paper letters and stickers
3. **Choose a file** — for PDFs already on the device

### Screen 6 — Confirmation (the most important screen in the app)

Every extraction lands here. Nothing is ever written without passing through it.

```
┌──────────────────────────────────────┐
│  Is this right?                      │
│                                      │
│  Title      Car insurance — AXA    ✎ │
│  Expires    14 October 2026        ✎ │
│  Amount     MYR 1,840              ✎ │
│  Reference  AX-88213               ✎ │
│  Category   Insurance              ✎ │
│                                      │
│  ⚠ This date could also read         │
│    10 April 2026. Which is right?    │
│    [14 Oct 2026]  [10 Apr 2026]      │
│                                      │
│  [ Save ]        [ Discard ]         │
└──────────────────────────────────────┘
```

- Every field editable inline.
- Low-confidence fields are visually marked and focused first.
- Ambiguous dates present **both** readings explicitly — never guess.
- The source document thumbnail is shown alongside, so the user can verify without leaving.

This screen is what makes an imperfect AI layer safe. Do not let anyone talk you into
"auto-save when confidence is high."

### Screen 7 — Settings

Grouped, plain, no cleverness:

- **Reminders** — default offsets, quiet hours, daily digest time, digest on/off
- **Region** — country, language, currency, timezone
- **Capture** — forwarding address, regenerate address
- **Privacy** — what we store, where it's stored, export everything, delete account
- **Subscription** — current plan, manage
- **About** — version, support, legal

Export and delete are one tap each and are not hidden. Making them prominent is a trust signal that
costs you almost nothing and earns disproportionate goodwill.

---

## Chapter 11 — Writing the words

The copy carries more of this product than the interface does. Three rules.

**1. State the fact, then the consequence, then the action.**
> Car insurance expires in 7 days. Policy AX-88213. Tap to view document.

**2. Never use the word "manage."** Users do not want to manage anything. They want to not be
caught out.

**3. Numbers over adjectives.** "In 7 days" beats "soon." "MYR 1,840" beats "upcoming payment."

### The copy reference

| Context | Write this | Not this |
|---|---|---|
| Empty state | "Nothing tracked yet. Add your car insurance — it's usually the expensive one." | "Get organised!" |
| Notification, 30d | "Car insurance expires in 30 days · MYR 1,840" | "Upcoming renewal" |
| Notification, 1d | "Car insurance expires tomorrow · MYR 1,840 · Policy AX-88213" | "Don't forget!" |
| Overdue | "Home insurance expired 3 days ago. You may not be covered." | "Overdue item" |
| Extraction fail | "Couldn't read the date on this one. Here's what we got — can you fill in the rest?" | "Error processing document" |
| Free limit | "You're tracking 10 of 10. Renewly Plus removes the limit." | "Upgrade now!" |
| Paywall | "Never miss a renewal again." | "Unlock AI-powered features" |
| Delete account | "This permanently deletes your items and documents. It can't be undone." | "Are you sure?" |

### Notification copy is a first-class artefact

Write every notification string before building the notification system. There are fewer than
twenty. They are the most-read text in your product by an order of magnitude, and they are the only
copy that determines whether the product works at all.

---
---
# PART IV — ARCHITECTURE

---

## Chapter 12 — System overview

```
                    ┌─────────────────────────┐
                    │   React Native / Expo   │
                    │      iOS + Android      │
                    │                         │
                    │  UI ── hooks ── cache   │
                    └───────────┬─────────────┘
                                │ HTTPS
                    ┌───────────▼─────────────┐
                    │        Supabase         │
                    │  Auth · Postgres · RLS  │
                    │    Storage (private)    │
                    └───────────┬─────────────┘
                                │
          ┌─────────────────────┼─────────────────────┐
          │                     │                     │
   ┌──────▼──────┐      ┌───────▼───────┐    ┌────────▼────────┐
   │ Inbound     │      │  Reminder     │    │  Extraction     │
   │ email fn    │      │  sweep (cron) │    │  service fn     │
   │             │      │  every 15 min │    │  → LLM provider │
   └──────┬──────┘      └───────┬───────┘    └────────┬────────┘
          │                     │                     │
          └─────────────────────┼─────────────────────┘
                                │
                        ┌───────▼───────┐
                        │  Push (Expo)  │
                        └───────────────┘
```

Four server-side components, all serverless functions. No dedicated servers, no queues, no
microservices. This entire system costs near nothing until you have thousands of users.

### The layer contract

| Layer | Owns | Never does |
|---|---|---|
| **UI components** | Rendering, local interaction state | Business logic, date maths, network calls |
| **Hooks** | Data fetching, cache, optimistic updates | Date maths, formatting decisions |
| **Domain (`/lib`)** | Recurrence, scheduling, urgency, scoring — pure functions | Any I/O, any framework import |
| **Services** | Supabase calls, storage, push registration | Business rules |
| **Edge functions** | Extraction, reminder sweep, inbound email | Returning HTML or controlling UI |
| **Database** | Truth, constraints, RLS | Business logic beyond constraints |

The domain layer is the crown jewel. It imports nothing from React, nothing from Supabase, nothing
from the date library's locale modules. It is pure functions over plain objects, and it is the only
part of the codebase with exhaustive tests.

### Folder structure

```
/app                      Expo Router routes
/features
  /items                  list, detail, add, edit
    /components
    /hooks
    /schema.ts
  /capture                camera, file, forwarding
  /confirmation
  /reminders
  /onboarding
  /settings
  /subscription
/lib
  /dates                  ★ the recurrence + reminder engine (pure)
  /money                  minor units, formatting, currency
  /urgency                grouping rules (pure)
  /validation             zod schemas shared with edge functions
/services
  supabase.ts
  storage.ts
  push.ts
  analytics.ts
  extraction.ts           client-side interface only
/i18n
  /locales/en.json …
/countrypacks
  MY.json  SG.json  GB.json  AE.json  IN.json …
/types
/hooks
/utils
/supabase
  /functions
    extract/
    inbound-email/
    reminder-sweep/
  /migrations
/tests
```

**Rule:** if a file in `/lib` imports from `/features` or `/services`, the architecture has been
violated. Add a lint rule that enforces this. It will save you repeatedly.

---

## Chapter 13 — The data model

### Core tables

```sql
-- profiles: one per user, created by trigger on auth.users insert
create table profiles (
  id                uuid primary key references auth.users on delete cascade,
  country           char(2)     not null,           -- ISO-3166-1 alpha-2
  locale            text        not null,           -- BCP-47, e.g. 'en-MY'
  timezone          text        not null,           -- IANA, e.g. 'Asia/Kuala_Lumpur'
  currency          char(3)     not null,           -- ISO-4217
  default_offsets   int[]       not null default '{30,7,1}',
  quiet_hours_start smallint    not null default 21,
  quiet_hours_end   smallint    not null default 8,
  digest_hour       smallint    not null default 8,
  digest_enabled    boolean     not null default true,
  inbound_token     text        not null unique,    -- the forwarding address local-part
  plan              text        not null default 'free',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- items: THE central object. one type covers every category.
create table items (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users on delete cascade,
  title             text not null,
  category          text,                            -- country-pack key
  provider          text,
  reference_number  text,
  expires_at        date not null,                   -- DATE, not timestamptz. see ch.15
  timezone          text not null,                   -- item's own tz
  amount_minor      bigint,                          -- NEVER a float
  currency          char(3),
  renewal_cycle     text not null default 'none',    -- none|monthly|quarterly|annual|biennial|custom
  cycle_months      smallint,                        -- only when cycle = 'custom'
  reminder_offsets  int[] not null default '{30,7,1}',
  status            text not null default 'active',  -- active|renewed|dismissed|expired|incomplete
  source            text not null default 'manual',  -- manual|email|photo|file|starter
  extraction_id     uuid references extractions(id),
  country_pack_key  text,
  document_id       uuid references documents(id),
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint amount_needs_currency check (amount_minor is null or currency is not null),
  constraint custom_needs_months  check (renewal_cycle <> 'custom' or cycle_months is not null)
);

create index items_user_expires on items (user_id, expires_at) where status = 'active';

-- item_events: append-only history. never update, never delete.
create table item_events (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references items on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  type       text not null,        -- created|renewed|snoozed|edited|dismissed|reminder_sent|reminder_opened|reminder_acted
  payload    jsonb,
  occurred_at timestamptz not null default now()
);

-- reminders: materialised schedule. recomputed whenever an item changes.
create table reminders (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references items on delete cascade,
  user_id     uuid not null references auth.users on delete cascade,
  fire_at     timestamptz not null,    -- resolved to absolute UTC instant
  offset_days int not null,
  status      text not null default 'pending',  -- pending|sent|skipped|cancelled
  sent_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index reminders_due on reminders (fire_at) where status = 'pending';

-- documents
create table documents (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  storage_path  text not null,
  mime_type     text not null,
  byte_size     bigint not null,
  sha256        text not null,
  created_at    timestamptz not null default now(),
  unique (user_id, sha256)           -- dedupe: never store or extract twice
);

-- extractions: every AI call, for accuracy measurement and cost control
create table extractions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  source      text not null,          -- email|photo|file
  input_hash  text not null,
  model       text not null,
  input_tokens  int,
  output_tokens int,
  cost_micros   bigint,               -- cost in millionths of a unit
  confidence  numeric(3,2),
  raw_output  jsonb,
  corrected   boolean default false,  -- set true if user edited on confirmation
  created_at  timestamptz not null default now()
);

create table subscriptions (
  user_id      uuid primary key references auth.users on delete cascade,
  plan         text not null,
  store        text,                  -- apple|google
  status       text not null,
  renews_at    timestamptz,
  updated_at   timestamptz not null default now()
);

create table usage (
  user_id           uuid not null references auth.users on delete cascade,
  period            date not null,     -- first day of month
  extractions_used  int not null default 0,
  primary key (user_id, period)
);
```

### The design decisions worth defending

**`expires_at` is a `date`, not a `timestamptz`.** An insurance policy expires *on 14 October*, not
at an instant. Storing it as a timestamp invites timezone-shifting bugs where a user flying to
another country sees their expiry move by a day. The item carries its own `timezone` separately,
used only to resolve reminders into absolute instants. This is one of the most consequential
decisions in the schema — get it wrong and you will chase phantom off-by-one bugs forever.

**Money is `amount_minor` + `currency`.** Never a float. Never a formatted string. Never a symbol in
the database. `1840.50 MYR` is `{ amount_minor: 184050, currency: 'MYR' }`. Format at render time
with `Intl.NumberFormat` and the device locale. Note that some currencies have zero decimals (JPY,
KRW) and a few have three (KWD, BHD) — the minor-unit exponent comes from a currency table, not a
hardcoded `100`.

**`item_events` is append-only.** It gives you history, analytics, debugging, and the renewal strip
on the detail screen, for almost no cost. Never update or delete a row in it.

**`reminders` is materialised, not computed at query time.** The sweep function needs a cheap
indexed query (`fire_at < now() and status = 'pending'`). Computing reminder times across all users
on every sweep does not scale and cannot be indexed. When an item changes, delete its pending
reminders and recreate them — the recompute is cheap and idempotent.

**`documents` has a `unique (user_id, sha256)`.** This prevents both duplicate storage and, more
importantly, duplicate extraction. Users forward the same email twice constantly.

**`extractions.corrected`** is how you measure and improve prompt quality with real data, for free.

### Row-Level Security

Every table. No exceptions. Written on day one, not retrofitted.

```sql
alter table items enable row level security;

create policy items_select on items for select
  using (auth.uid() = user_id);
create policy items_insert on items for insert
  with check (auth.uid() = user_id);
create policy items_update on items for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy items_delete on items for delete
  using (auth.uid() = user_id);
```

Repeat for every table. Test RLS explicitly: write an integration test that authenticates as user A
and asserts that a query for user B's items returns zero rows. Do this before you write any feature
that reads data.

---

## Chapter 14 — Type and validation contracts

One schema definition, shared between client and edge functions. Zod at every boundary.

```ts
// /lib/validation/item.ts
import { z } from 'zod';

export const RenewalCycle = z.enum([
  'none','monthly','quarterly','annual','biennial','custom'
]);

export const ItemStatus = z.enum([
  'active','renewed','dismissed','expired','incomplete'
]);

export const ItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(120),
  category: z.string().max(60).nullable(),
  provider: z.string().max(120).nullable(),
  referenceNumber: z.string().max(80).nullable(),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),   // plain calendar date
  timezone: z.string(),
  amountMinor: z.number().int().nonnegative().nullable(),
  currency: z.string().length(3).nullable(),
  renewalCycle: RenewalCycle,
  cycleMonths: z.number().int().min(1).max(120).nullable(),
  reminderOffsets: z.array(z.number().int().min(0).max(365)).max(6),
  status: ItemStatus,
  source: z.enum(['manual','email','photo','file','starter']),
}).refine(i => i.amountMinor === null || i.currency !== null,
  { message: 'amount requires currency' })
 .refine(i => i.renewalCycle !== 'custom' || i.cycleMonths !== null,
  { message: 'custom cycle requires cycleMonths' });

export type Item = z.infer<typeof ItemSchema>;
```

**The rule:** nothing enters the application — from the network, from the model, from a deep link,
from storage — without passing a Zod parse. Validation failure is handled, never thrown into the
void. This is the single cheapest defence against an entire class of production bugs.

---
---

# PART V — THE DATE ENGINE

---

## Chapter 15 — Why this chapter matters most

The date engine is roughly 400 lines of code. It is the only part of this product that cannot be
wrong. Everything else — the design, the AI, the marketing — is recoverable. A wrong date is not:
the user misses the thing they paid you to prevent, and they never trust you again.

Budget more time for this than feels reasonable. Write the tests first. This is the one place in
the book where the advice is *slow down*.

### The three concepts, kept strictly separate

1. **Calendar date** — `2026-10-14`. No time, no zone. This is what an expiry *is*.
2. **Local wall time** — `2026-09-14 08:00` in `Asia/Kuala_Lumpur`. When a reminder should feel like
   it fires.
3. **Absolute instant** — a UTC timestamp. What the scheduler actually compares against.

Conversion happens in exactly one direction, in exactly one function. Every bug in this domain comes
from blurring these three.

---

## Chapter 16 — Recurrence

### The month-end problem

Add one month to 31 January. There is no 31 February. Every date library resolves this differently,
and the choice is a *product* decision, not a technical one.

**The rule: clamp to the last valid day of the target month.** 31 Jan + 1 month = 28 Feb (29 in a
leap year). Then — critically — the *next* advance is computed from the **original anchor day**, not
from the clamped result. Otherwise a monthly item anchored on the 31st drifts permanently to the
28th after one February.

```ts
// /lib/dates/advance.ts  — pure, no imports beyond a date primitive
export function advance(
  anchorDay: number,        // 1-31, the ORIGINAL day of month
  from: CalendarDate,
  months: number
): CalendarDate {
  const targetMonth = from.month + months;
  const year  = from.year + Math.floor((targetMonth - 1) / 12);
  const month = ((targetMonth - 1) % 12) + 1;
  const day   = Math.min(anchorDay, daysInMonth(year, month));
  return { year, month, day };
}

export function daysInMonth(year: number, month: number): number {
  return [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30,
          31, 31, 30, 31, 30, 31][month - 1];
}

export const isLeap = (y: number) =>
  (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
```

Store `anchor_day` on the item, derived at creation from the first `expires_at`. Without it, drift
is inevitable.

### Cycle mapping

| Cycle | Months | Notes |
|---|---|---|
| none | — | One-off. Passport, a specific warranty. After expiry, status → `expired`. |
| monthly | 1 | Most subscriptions |
| quarterly | 3 | Some utilities, some taxes |
| annual | 12 | Insurance, vehicle tax, memberships — the dominant case |
| biennial | 24 | Some inspections |
| custom | n | User-specified 1–120 |

Deliberately **no weekly cycle.** Weekly obligations are chores, not renewals. Adding it invites the
product to become a task manager. Hold the line.

### Mark-renewed semantics

When the user taps Mark renewed:

1. Write an `item_event` of type `renewed` with the *old* `expires_at` in the payload
2. If cycle is `none` → set status `expired`, stop
3. Otherwise → `expires_at = advance(anchorDay, expiresAt, cycleMonths)`
4. **If the new date is still in the past** (they renewed something long-lapsed), advance repeatedly
   until it is in the future. Cap the loop at 200 iterations and log if hit.
5. Delete all `pending` reminders for the item
6. Regenerate reminders from the new date
7. Status back to `active`

Step 4 is the one everyone forgets. A user who adds a three-years-lapsed item and marks it renewed
must not end up with a date still in the past.

---

## Chapter 17 — Reminder scheduling

### The resolution function — the only place the three concepts meet

```ts
// /lib/dates/schedule.ts
export function resolveReminderInstant(
  expiresAt: CalendarDate,
  offsetDays: number,
  timezone: string,
  digestHour: number,          // e.g. 8
  quiet: { start: number; end: number }
): Date {
  // 1. subtract offset in CALENDAR days — never in milliseconds
  const target = subtractDays(expiresAt, offsetDays);

  // 2. pick the wall-clock hour
  let hour = digestHour;

  // 3. shift out of quiet hours forward to the next allowed hour
  if (inQuietHours(hour, quiet)) hour = quiet.end;

  // 4. convert local wall time → absolute UTC instant, DST-aware
  return zonedWallTimeToInstant(
    { ...target, hour, minute: 0 }, timezone
  );
}
```

**Never subtract `offsetDays * 86_400_000` milliseconds.** Across a DST boundary a day is 23 or 25
hours, and your reminder lands on the wrong calendar day. Subtract calendar days on the calendar
date, then convert once at the end.

### DST edge cases you must handle explicitly

- **Spring forward.** 02:00–03:00 does not exist. If the resolved wall time falls in the gap, shift
  forward to the first valid instant.
- **Fall back.** 02:00–03:00 occurs twice. Choose the **first** occurrence, deterministically.
- **Zones that changed rules historically.** Your date library's tz database handles this only if
  you keep it updated. Pin the version and update it deliberately.
- **User travels.** Their profile timezone changes. Pending reminders must be recomputed. Handle
  this on app foreground: if `Intl.DateTimeFormat().resolvedOptions().timeZone` differs from the
  stored profile timezone, prompt — *"You appear to be in Singapore. Update your reminder times?"* —
  and never change it silently. Silent changes to when reminders fire destroy trust.

### Generation

When an item is created or changed:

```ts
function generateReminders(item: Item, profile: Profile): Reminder[] {
  return item.reminderOffsets
    .map(offset => ({
      itemId: item.id,
      offsetDays: offset,
      fireAt: resolveReminderInstant(
        item.expiresAt, offset, item.timezone,
        profile.digestHour, profile.quietHours
      ),
    }))
    .filter(r => r.fireAt > new Date())        // drop reminders already in the past
    .filter(dedupeByCalendarDay);              // never two reminders for one item in one day
}
```

Both filters matter. Add an item expiring in 3 days with offsets `[30, 7, 1]` and two of the three
are already historical — firing them immediately would be a catastrophic first impression.

### The sweep

A cron edge function, every 15 minutes:

```sql
select * from reminders
where status = 'pending' and fire_at <= now()
order by fire_at limit 500;
```

For each: verify the parent item is still `active` (it may have been renewed since), group by user,
batch into a single digest per user, dispatch push, mark `sent`, write `item_event`.

**Idempotency is mandatory.** The sweep will re-run on overlap or retry. Mark `sent` in the same
transaction as dispatch, or use an advisory lock. A user receiving the same reminder five times will
uninstall faster than one who receives none.

---

## Chapter 18 — The test suite that protects you

This is the highest-value test file in the project. Write it before the implementation.

```ts
describe('advance', () => {
  it('31 Jan + 1 month clamps to 28 Feb in a common year', ...);
  it('31 Jan + 1 month clamps to 29 Feb in a leap year', ...);
  it('does not drift: 31 Jan → Feb → Mar returns to the 31st', ...);
  it('29 Feb + 12 months → 28 Feb in a common year', ...);
  it('handles 12-month wrap across year boundary', ...);
  it('handles 24-month biennial', ...);
  it('handles custom 18-month cycle', ...);
});

describe('resolveReminderInstant', () => {
  it('subtracts calendar days, not milliseconds', ...);
  it('crosses a spring-forward boundary without losing a day', ...);
  it('crosses a fall-back boundary and picks the earlier instant', ...);
  it('shifts out of quiet hours forward, never backward', ...);
  it('handles a +14 offset timezone (Pacific/Kiritimati)', ...);
  it('handles a -11 offset timezone (Pacific/Niue)', ...);
  it('handles a half-hour zone (Asia/Kolkata)', ...);
  it('handles a 45-minute zone (Asia/Kathmandu)', ...);
  it('handles a zone with no DST', ...);
  it('handles southern-hemisphere DST (Australia/Sydney)', ...);
});

describe('markRenewed', () => {
  it('advances by cycle', ...);
  it('advances repeatedly when the item is long lapsed', ...);
  it('caps the advance loop and logs', ...);
  it('sets status expired for cycle=none', ...);
  it('cancels all pending reminders', ...);
  it('regenerates reminders from the new date', ...);
  it('writes an item_event with the previous date', ...);
});

describe('generateReminders', () => {
  it('drops offsets already in the past', ...);
  it('dedupes two offsets landing on the same calendar day', ...);
  it('produces nothing for an item expiring today', ...);
  it('is deterministic: same input, same output, always', ...);
});
```

**Property-based testing is worth it here.** Generate ten thousand random (date, cycle, timezone,
offset) tuples and assert invariants:

- A generated reminder is never after the expiry date
- A generated reminder is never in the past at generation time
- Advancing forward N times then computing backwards returns the anchor
- The resolved instant always maps back to the intended local calendar day

These invariants catch the bugs that hand-written cases miss.

---
---

# PART VI — GOING GLOBAL

---

## Chapter 19 — Global from the first commit

Internationalisation retrofitted is a rewrite. Done from commit one it costs perhaps two extra days
and unlocks every market permanently.

The insight that makes this cheap: **the object is universal.** A thing with an expiry date, an
amount and a cycle is identical in Kuala Lumpur, Dubai, Manchester and São Paulo. Only the surface
varies — and surface variation is configuration.

| Varies | Handled by |
|---|---|
| Language | i18n string catalogue |
| Currency + formatting | Minor units + `Intl.NumberFormat` |
| Date format | `Intl.DateTimeFormat` with the device locale |
| Date *parsing* ambiguity | Explicit user disambiguation |
| Obligation types and names | Country pack JSON |
| Typical renewal cycles | Country pack JSON |
| Public holidays | Optional holiday calendar per country |
| Text direction | RTL-safe layout |
| Data residency | Region-pinned storage |
| Payment methods | Store billing — not your problem |

Nothing in that table requires a code fork.

---

## Chapter 20 — Money

```ts
// /lib/money/index.ts
export interface Money { amountMinor: number; currency: string }

const EXPONENTS: Record<string, number> = {
  JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, XAF: 0, XOF: 0,
  KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3,
  // everything else defaults to 2
};

export const exponentOf = (c: string) => EXPONENTS[c] ?? 2;

export function format(m: Money, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: m.currency,
  }).format(m.amountMinor / 10 ** exponentOf(m.currency));
}

export function parse(input: string, currency: string): number {
  // strip grouping separators locale-aware, then scale to minor units
  const normalised = normaliseNumeric(input);
  return Math.round(parseFloat(normalised) * 10 ** exponentOf(currency));
}
```

### The absolute rules

1. **Never store a float.** `0.1 + 0.2 !== 0.3`. Currency in floating point is a defect waiting for
   a support ticket.
2. **Never store a symbol.** `$` is ambiguous across at least eight currencies.
3. **Never convert currencies.** An item in AED stays in AED. Displaying a converted total requires a
   rate source, a rate date, and a support burden. If a user has items in three currencies, show
   three subtotals. This is correct *and* cheaper.
4. **Format at render, never at write.**

---

## Chapter 21 — Dates across locales

Display is easy: `Intl.DateTimeFormat`. Parsing is where products break.

### The ambiguity problem

`03/04/2027` is 3 April in most of the world and 4 March in the United States. An extracted date
from a document is frequently ambiguous, and **guessing is unacceptable** in a product whose entire
promise is date correctness.

The rule: when day ≤ 12 and month ≤ 12 and the source format is not explicit, mark
`date_ambiguous: true`, return both readings, and make the user choose on the confirmation screen.
It costs one tap. A silent wrong guess costs the user their renewal and you their trust.

```ts
export function disambiguate(
  raw: string, locale: string
): { primary: CalendarDate; alternate: CalendarDate | null } {
  const parsed = parseWithLocale(raw, locale);
  const swapped = swapDayMonth(parsed);
  const ambiguous =
    isValid(swapped) &&
    parsed.day <= 12 && parsed.month <= 12 &&
    parsed.day !== parsed.month;
  return { primary: parsed, alternate: ambiguous ? swapped : null };
}
```

### Other date landmines

- **Two-digit years.** `27` — pivot at +20/-80 years from today, and flag as low confidence.
- **Non-Gregorian calendars.** Some documents in some markets use Hijri or Buddhist Era dates.
  Detect by year range (BE years are ~543 higher; Hijri ~578 lower) and convert explicitly. Do not
  attempt this in v1 unless a launch market demands it — just flag for manual entry.
- **Month names in other languages.** Your extraction prompt should receive the locale so the model
  interprets "Oktober" or "أكتوبر" correctly.
- **Relative phrases.** "Valid for 12 months from issue" is a duration, not a date. Extract the
  issue date and the duration separately, then compute with your own engine — never let the model
  do the arithmetic.

---

## Chapter 22 — Country packs

A country pack is a JSON file. Adding a market means adding a file and a translation. It must never
mean touching application logic.

```json
{
  "country": "MY",
  "defaultCurrency": "MYR",
  "defaultLocale": "en-MY",
  "starterItems": [
    { "key": "car_insurance",  "label": "Car insurance",
      "category": "insurance", "cycle": "annual", "offsets": [30,14,7,1], "priority": 1 },
    { "key": "road_tax",       "label": "Road tax",
      "category": "vehicle",   "cycle": "annual", "offsets": [30,7,1],    "priority": 2 },
    { "key": "puspakom",       "label": "Vehicle inspection",
      "category": "vehicle",   "cycle": "annual", "offsets": [30,7],      "priority": 8 },
    { "key": "home_insurance", "label": "Home insurance",
      "category": "insurance", "cycle": "annual", "offsets": [30,7,1],    "priority": 3 },
    { "key": "passport",       "label": "Passport",
      "category": "identity",  "cycle": "none",   "offsets": [180,90,30], "priority": 4 },
    { "key": "driving_licence","label": "Driving licence",
      "category": "identity",  "cycle": "custom", "cycleMonths": 60,
      "offsets": [60,30,7], "priority": 5 }
  ],
  "categories": [
    { "key": "insurance", "label": "Insurance", "defaultOffsets": [30,7,1] },
    { "key": "vehicle",   "label": "Vehicle",   "defaultOffsets": [30,7,1] },
    { "key": "identity",  "label": "Identity",  "defaultOffsets": [180,90,30] },
    { "key": "utility",   "label": "Utilities", "defaultOffsets": [14,3] },
    { "key": "subscription","label":"Subscriptions","defaultOffsets": [7,1] },
    { "key": "warranty",  "label": "Warranty",  "defaultOffsets": [30] },
    { "key": "health",    "label": "Health",    "defaultOffsets": [30,7] },
    { "key": "property",  "label": "Property",  "defaultOffsets": [60,30,7] }
  ],
  "holidays": "MY-2026.json"
}
```

Note the longer offsets on identity documents: a passport renewal needs six months of warning, not
thirty days. That nuance is exactly what a country pack encodes.

### Choosing launch markets

Pick three to five where you can *personally reach users*, not the largest by population. The
criteria, in order:

1. You can reach the segment (a community, a network, a channel you already have)
2. English is workable for v1
3. High vehicle ownership and mandatory insurance — the universal hook
4. Card-based app-store purchasing is normal
5. No data-residency law that requires in-country infrastructure on day one

Ship all launch markets with the correct currency, date format and country pack, but a single
English interface. **Add a language only when a market proves demand.** Translating early is a
maintenance burden against unproven markets.

### i18n hygiene

- Every string through the catalogue from commit one. Add a lint rule banning string literals in JSX.
- Use ICU message format for plurals and gender — "1 day" vs "2 days" is not string concatenation.
- Never build a sentence from fragments; languages reorder clauses.
- Leave 40% expansion room in every layout. German and Finnish will break tight buttons.
- Test with pseudo-localisation (`[!!! Çár ïñsüråñçé !!!]`) to catch hardcoded strings and
  truncation before a translator ever sees the app.
- Test RTL by forcing layout direction; check that icons mirror and dates don't.

---
---
# PART VII — THE AI LAYER

---

## Chapter 23 — The 90/10 discipline

The commercial viability of this product rests on one architectural decision: **AI does exactly one
job.**

| Owned by deterministic code (free, instant, testable) | Owned by AI (costs money, can be wrong) |
|---|---|
| Recurrence and date arithmetic | Reading a date out of messy text |
| Reminder scheduling and dispatch | Reading an amount out of messy text |
| Urgency grouping | Guessing a sensible title |
| Currency formatting | Guessing a category |
| Search, sort, filter | Spotting a reference number |
| Free-tier enforcement | — |
| Every screen and interaction | — |
| Notification composition | — |

That is the whole boundary. AI converts unstructured input into a structured *candidate*. A human
confirms it. Code does everything else.

### Why this is non-negotiable

**Cost.** A product that calls a model on every app open has a per-user monthly cost that scales
with engagement — which means your best users are your most expensive. Here, extraction happens a
few dozen times in a user's first month and a handful per month after. Marginal cost stays in cents.

**Reliability.** Models drift, deprecate, rate-limit and go down. If the model is optional, an
outage degrades the product. If it's load-bearing, an outage kills it.

**Correctness.** Models are poor at arithmetic and worse at calendars. Asking one to compute "30 days
before 14 October, adjusted for the user's timezone" is asking for a wrong answer at a random
frequency. Your engine does that perfectly, for free, forever.

**Trust.** Confirmation-before-save means a model error costs two seconds. Auto-save means a model
error costs a renewal.

### The cost model

Rough shape, per user:

```
Onboarding + first month:  ~25 extractions
Steady state:              ~4 extractions/month
Tokens per extraction:     ~1,200 in / ~150 out  (after preprocessing)
Model:                     small/fast tier
Effective cost:            fractions of a cent per extraction
→ Year-one cost per user:  well under 1% of ARPU
```

Compare with a naive design that calls a large model on every app open for a user opening it
twenty times a month: two orders of magnitude more expensive, and worse.

**Operational rule:** log `cost_micros` on every extraction. Review weekly. If AI cost exceeds 20%
of ARPU, you have an architectural problem, not a pricing problem — move work into deterministic
code.

---

## Chapter 24 — The extraction contract

### Input

```json
{
  "text": "<preprocessed, truncated source text>",
  "locale": "en-MY",
  "country": "MY",
  "today": "2026-09-28",
  "currencyHint": "MYR",
  "categories": ["insurance","vehicle","identity","utility","subscription","warranty","health","property"]
}
```

### Output — strict, validated, nothing else

```json
{
  "title": "Car insurance — AXA",
  "expiresAt": "2026-10-14",
  "dateAmbiguous": false,
  "alternateDate": null,
  "amountMinor": 184000,
  "currency": "MYR",
  "category": "insurance",
  "renewalCycle": "annual",
  "provider": "AXA",
  "referenceNumber": "AX-88213",
  "confidence": 0.91,
  "fieldConfidence": {
    "expiresAt": 0.95, "amountMinor": 0.88, "referenceNumber": 0.72
  }
}
```

Parsed with Zod. Any schema violation → discard the output entirely and fall back to a pre-filled
manual form. Never partially trust a malformed response.

### The system prompt

```
You extract structured renewal data from documents. You return JSON only.

RULES
- Return ONLY valid JSON matching the schema. No prose, no markdown, no code fences.
- Never calculate or infer a date from a duration. If the document says "valid for 12
  months from 3 March 2026", return expiresAt as null and put the issue date and
  duration in `notes`. The application computes dates, not you.
- If a date could be read two ways (e.g. 03/04/2027 as day/month or month/day), set
  dateAmbiguous true and provide both readings. Never pick one silently.
- Return amounts in MINOR UNITS as integers. 1,840.00 MYR → 184000. If you are not
  certain of the currency, return null for both amount and currency.
- If a field is not clearly present, return null. Do not guess. A null is always
  better than a plausible invention.
- confidence is your honest probability that the whole extraction is correct.
- fieldConfidence gives per-field probabilities for expiresAt, amountMinor and
  referenceNumber.
- Interpret month names and date formats according to the supplied locale.
- Choose category strictly from the supplied list.

SCHEMA
{ ...the schema... }
```

The two most important lines are the ones forbidding date arithmetic and forbidding silent
disambiguation. They are what keep the model inside its competence.

---

## Chapter 25 — Preprocessing: where the savings are

Most of your cost reduction happens before the model call, not in model choice.

```ts
export function preprocess(raw: string): string {
  return pipe(raw,
    stripHtml,                  // emails are mostly markup
    stripQuotedReplies,         // "On 14 Sep, X wrote:" and everything after
    stripSignatures,            // after "--" or the common patterns
    stripLegalBoilerplate,      // "This email and any attachments..."
    stripTrackingPixelsAndUrls,
    collapseWhitespace,
    selectRelevantWindows,      // ★ the big one
    truncate(6000)              // hard ceiling
  );
}
```

`selectRelevantWindows` is the highest-leverage function: scan for date-like patterns, currency
symbols, and keywords (expire, renew, valid until, due, policy, reference, premium) — then send only
the surrounding ±400 characters of each hit, joined. A 40KB renewal email typically reduces to
1–2KB with no loss of extractable signal. That is a 20× cost reduction from string manipulation
alone.

### Dedupe before you spend

```ts
const hash = sha256(preprocessed);
const existing = await findExtractionByHash(userId, hash);
if (existing) return existing.rawOutput;   // zero cost
```

Users forward the same email two or three times. Providers send identical reminders monthly. This
cache pays for itself immediately.

### Image and PDF handling

- **PDF with a text layer** → extract text, use the text path. Never send the image. Most renewal
  documents are text PDFs.
- **Scanned PDF or photo** → try on-device OCR first (both platforms ship a capable text recogniser
  at zero marginal cost). Send the recognised text, not the image.
- **Only if OCR is unusable** → send the image to a vision model. This is your most expensive path;
  count it separately, rate-limit it harder, and consider making it Plus-only.

Downscale any image to the minimum resolution that preserves legibility before it leaves the device.

---

## Chapter 26 — Failure handling

Every AI path has a deterministic fallback. Write the fallback first.

| Failure | Response |
|---|---|
| Timeout (>8s) | Cancel. Open manual form pre-filled with anything regex found. |
| Malformed JSON | Retry once with a repair instruction. Then fall back. |
| Schema violation | Discard entirely. Fall back. |
| `confidence < 0.5` | Show confirmation screen with **all** fields flagged for review. |
| `expiresAt` null | Open manual form with everything else filled. The date is the one field the user must supply. |
| Rate limit / quota | Queue for later, tell the user plainly, offer manual entry now. |
| Provider outage | Feature flag off. Capture screen shows manual entry only, with an honest banner. |

The regex fallback is worth building properly. A simple date-pattern scanner plus a currency-amount
scanner will correctly pre-fill perhaps 40% of documents with zero model cost. Run it *always* — it
provides the fallback values and also a cross-check against the model output.

### Cross-checking

When regex and model agree on the date, raise confidence. When they disagree, flag the field and
show both on the confirmation screen. This is free accuracy.

### The abuse and quota model

- Free tier: 15 extractions/month, enforced **server-side** in the `usage` table
- Plus: 200/month fair use, enforced the same way
- Per-user rate limit: 10 per hour
- Inbound email: reject attachments >10MB, reject unknown senders to a token address after N
  failures, rotate the token on request

Never enforce a limit only in the client. The inbound-email path has no client at all.

---

## Chapter 27 — Improving extraction with real data, for free

The `extractions.corrected` flag is your entire quality programme.

1. When the user edits a field on the confirmation screen, record which field and the delta
2. Weekly, query: which fields are corrected most often? which providers? which countries?
3. The patterns will be specific and fixable — one insurer's layout, one country's date format, one
   currency's grouping separator
4. Fix by adjusting preprocessing or adding a few-shot example to the prompt — almost never by
   changing models

**Track extraction accuracy as a first-class metric** alongside retention:

```
field accuracy = 1 − (corrections for field / extractions containing field)
```

Target ≥90% on `expiresAt`, ≥85% on `amountMinor`. Below that, users lose faith in forwarding and
revert to manual entry, which is survivable but removes your main differentiator.

Store enough of the input to debug — but respect retention limits. Store the preprocessed text and
the hash for 30 days, not the original document indefinitely.

---
---

# PART VIII — NOTIFICATIONS

---

## Chapter 28 — The notification is the product

Most users, most days, will not open this app. That is a success condition, not a failure. The
value is delivered on the lock screen.

This reframes everything: the notification is not a feature that points at the product. It **is**
the product. Design it first, write its copy before you build the engine, and treat its
action rate as your primary metric.

### Anatomy of a good notification

```
Car insurance expires in 7 days · MYR 1,840
Policy AX-88213 · tap to view document
```

Four things present:
1. **What** — the specific item, named as the user named it
2. **When** — a concrete interval, never "soon"
3. **How much** — the amount makes it consequential
4. **What to do** — a tappable action that resolves it

Compare: *"You have 1 upcoming renewal."* That requires opening the app to learn anything, which
means it will be swiped away.

### The digest rule

**At most one notification per user per day.** If three items fall on the same day:

```
3 renewals coming up
Car insurance (7d) · Road tax (7d) · Netflix (1d) · MYR 1,985 total
```

Tapping opens the list filtered to those items. Never send three separate pushes. The moment your
app is a source of notification volume, it has betrayed its own premise.

### Timing

- Default 08:00 local, user-configurable
- Quiet hours 21:00–08:00 by default, never overridden
- Never on the local public holiday if a holiday calendar is loaded — shift to the next working day
- Never at a weekend for `vehicle` and `utility` categories, where the action requires an office
  being open (a country-pack-configurable behaviour)

### Actionable notifications

Both platforms support inline actions. Use them:

- **[Mark renewed]** — resolves the item without opening the app. This is the single highest-value
  interaction in the product.
- **[Snooze 7 days]**
- **[View]**

A user who can clear a renewal from the lock screen will keep the app installed for years.

### The escalation ladder

| Offset | Tone | Purpose |
|---|---|---|
| 180/90d | Informational (identity documents only) | Lead time for passports and permits |
| 60d | Informational | Time to shop around |
| 30d | Standard | The decision window — the most important one |
| 7d | Firmer | Act now |
| 1d | Urgent | Last chance |
| Day of | Urgent | Today |
| +1d overdue | Consequence-stating | "You may not be covered" |
| +7d overdue | Final, then stop | Do not nag indefinitely |

**Stop after the +7 day overdue notice.** An app that nags forever about an item the user has
decided to ignore gets muted, and muting is permanent.

### Permission strategy

Never request notification permission on first launch. Request it after onboarding, once items
exist, with the reason visible:

> *"We'll warn you 30 days before each of these. That's the whole point."*

If denied, do not nag. Show a persistent, quiet banner on the list screen explaining what they're
missing, with a link to settings. Re-ask once, weeks later, immediately after a user manually marks
an item renewed — the moment of maximum demonstrated value.

### Measuring

```
delivery rate     = delivered / sent
open rate         = opened / delivered
action rate       = acted_upon / delivered      ★ primary metric
mute rate         = permission revoked / active users
```

Target action rate ≥50%. Below 30% means your copy or timing is wrong, and **you must fix that
before building anything else.** A product whose notifications are ignored has no product.

---
---

# PART IX — SECURITY, PRIVACY AND LAW

---

## Chapter 29 — What you are actually holding

Be clear-eyed. This app stores passport expiry dates, insurance policy numbers, vehicle
registration details, provider names, amounts, and scanned copies of identity and financial
documents.

That is a high-value target and a serious responsibility. A breach does not damage this product —
it ends it. Treat security as a constraint on the design, not a phase before launch.

### The data minimisation rule

For every field, ask: *do we need this to warn someone about a date?*

- Expiry date — yes
- Amount — yes, it drives urgency and usefulness
- Reference number — yes, it makes the notification actionable
- Provider name — yes
- **The full document** — only if the user chooses to store it. Make storage **opt-in per item**,
  not automatic. Most users want the date extracted and do not need the file kept.
- Document after extraction — offer "extract and delete" as the default for email forwarding

Every field you don't store is a field that can't leak.

---

## Chapter 30 — The security model

### Authentication
- Email magic link or OAuth. No password storage of your own.
- Short-lived access tokens, rotating refresh tokens.
- Biometric lock on app open as an opt-in setting — expected in this category and cheap to add.

### Authorisation
- RLS on every table, no exceptions, written before features.
- Edge functions use the user's JWT, never the service role key, except for the reminder sweep,
  which is a system process with an explicit, audited, narrow query.
- **Test RLS adversarially.** Write an integration test that authenticates as user A and attempts to
  read, update and delete user B's rows across every table. It must return zero rows and zero
  affected rows. Run it in CI.

### Documents
- Private bucket. Never public, never a guessable path.
- Access only via signed URLs with a 60-second expiry, minted per request.
- Storage path includes the user id so RLS-equivalent storage policies apply.
- Encrypted at rest by the platform; note this in your privacy copy.
- Deleted genuinely on account deletion, including from any backup retention window you can control.

### The inbound email surface — your largest attack surface

This endpoint accepts unauthenticated input from the open internet. Treat it accordingly:

- The address token is 16+ random characters, unguessable, and rotatable by the user
- Verify SPF/DKIM where available; flag unverified senders
- Reject attachments over 10MB and non-document MIME types
- Never execute, render, or follow links in received content
- Strip all HTML before anything else touches it
- Rate-limit hard per token; auto-suspend a token that receives obvious spam volume
- Never bounce with information: an invalid token gets a generic rejection, never "no such user"

### Client
- No secrets in the bundle. Assume anything shipped is public.
- Certificate pinning is optional; the operational risk of getting it wrong often exceeds the
  benefit for an app of this size.
- No third-party analytics, ad, or attribution SDKs. First-party events only. This is both a
  privacy position and a genuine marketing differentiator in this category.

### Logging
- Never log document contents, reference numbers, or extracted text
- Log hashes and IDs only
- Structured logs with a retention limit
- An error report must never carry user data

---

## Chapter 31 — Privacy as a product feature

Write a privacy screen inside the app — not a link to a legal page. Four short sections in plain
language:

**What we store.** "The items you add: title, date, amount, reference number. Documents only if you
choose to keep them."

**Where.** "In [region]. We don't move your data between regions."

**Who can see it.** "Only you. Our staff cannot read your items. Documents are encrypted."

**What we send to AI.** "When you forward a document, we send the relevant text to a language model
to read the date off it. We don't send your whole mailbox, and the model provider doesn't train on
it." — *Only write that last clause if your provider agreement actually guarantees it. Verify;
don't assume.*

Then two buttons: **Export everything** and **Delete my account.** Both one tap, both prominent.

This screen costs a day and is worth more than any feature you could build in the same day. In a
category where users hand over passport data, visible trustworthiness *is* the conversion mechanism.

---

## Chapter 32 — Legal and compliance

Not legal advice — an engineering checklist. Get a lawyer before launch in any regulated market.

### Applies universally, regardless of market
- **GDPR-grade handling for everyone.** Simpler than maintaining two regimes, and it satisfies
  nearly every other framework.
- Lawful basis stated, consent where required, granular and revocable
- Right to access → your export button
- Right to erasure → your delete button, and it must be real
- Data portability → a sane machine-readable export format (JSON + ICS + CSV)
- Breach notification process written **before** you need it
- A data processing record listing every sub-processor: hosting, model provider, push, email inbound

### Platform requirements
- Apple privacy nutrition labels — accurate, or you get rejected and then removed
- Google Data Safety form — same
- Account deletion must be available **in-app** (Apple requires it; do it everywhere)
- Subscription terms, restore purchases, and clear renewal disclosure on the paywall
- No use of advertising identifiers if you claim not to track

### Category-specific risks
- **Do not give advice.** Never "you should renew with X" or "this policy is inadequate."
  You state facts about dates. The moment you recommend a financial product, you may be
  conducting a regulated activity in several markets.
- **Do not act on the user's behalf.** No renewing, no cancelling, no payment. This is the
  bright line that keeps you out of financial regulation entirely.
- **Disclaim reliance carefully, but don't hide behind it.** Your terms should note the user
  remains responsible for their obligations. Your product should behave as though that disclaimer
  doesn't exist.

### The sub-processor list — maintain it from day one

| Function | Provider | Data seen | Region |
|---|---|---|---|
| Hosting + DB | Supabase | All item data | Pinned |
| Storage | Supabase | Documents | Pinned |
| Extraction | Model provider | Preprocessed text | Per agreement |
| Inbound email | Email service | Forwarded messages | Per agreement |
| Push | Expo / APNs / FCM | Notification titles ⚠ | Global |

Note the flag: **push notification content passes through Apple and Google.** Your notification
text therefore should not contain anything you wouldn't want on a lock screen in public. This is
another reason the reference number is fine but the full policy detail is not.

---
---
# PART X — WORKING WITH CLAUDE CODE

---

## Chapter 33 — Your role has changed

You are not the implementer. You are the architect, the reviewer, and the person who says no.

| You own | Claude Code owns |
|---|---|
| Vision and scope | Architecture proposals |
| Product decisions | Implementation |
| Customer interviews | Refactoring |
| Design judgement | Tests |
| Saying no to features | Migrations |
| Reviewing every diff | Bug fixing |
| Distribution and content | Documentation |
| Pricing and analytics | Boilerplate of every kind |

The failure mode is abdication. If you stop reading diffs, you will within two weeks have a codebase
you do not understand, cannot debug, and cannot extend. The speed is real, but it only compounds if
you stay the architect.

### The three rules

**1. Architecture before code.** The first session produces `ARCHITECTURE.md` and nothing else. It
becomes the project constitution and every later session references it.

**2. Vertical slices, never horizontal.** "Build all the screens" produces seven broken screens.
"Auth → onboarding → profile → schema, working end to end" produces a thing you can use.

**3. Read every diff.** Not to catch syntax errors — to catch architectural drift. Business logic
creeping into a component. A date computed with milliseconds. A hardcoded colour. These compound.

---

## Chapter 34 — The session protocol

### Session zero — the constitution

Paste the master prompt (Appendix A). Its first instruction is explicit: **produce
`ARCHITECTURE.md`, write no application code, then stop.**

Review it hard. This is the cheapest moment in the project to change your mind. Check specifically:

- [ ] Is `expires_at` a date, not a timestamp?
- [ ] Is money in minor units with a currency code?
- [ ] Is the date engine isolated in `/lib` with no framework imports?
- [ ] Is RLS specified on every table?
- [ ] Are reminders materialised rather than computed at query time?
- [ ] Is i18n scaffolded from the start?
- [ ] Is the AI boundary drawn where you drew it?
- [ ] Is there a `NOT_BUILDING` section?

Iterate until you'd be happy for someone else to build from it. Then commit it, and treat it as
read-only: changes to `ARCHITECTURE.md` require a deliberate decision and a note explaining why.

### Every subsequent session

Open with the same four lines:

```
Read ARCHITECTURE.md and NOT_BUILDING.md before doing anything.
This session: Sprint <n> — <one sentence>.
Scope: exactly <the sprint's items>. Nothing else.
When done: run typecheck, lint and tests; summarise what changed and any decisions you made.
```

Close each session by asking for:

```
Summarise: what changed, what decisions you made that I should know about, what you
deliberately did not do, and anything in ARCHITECTURE.md that this session contradicted.
```

That last clause is the important one. It surfaces drift you would otherwise find three sprints
later.

### The sprint sequence

| Sprint | Deliverable | Gate before moving on |
|---|---|---|
| 1 | Auth, onboarding with locale detection, profile, schema + RLS | RLS adversarial test passes |
| 2 | Manual item creation, list screen, detail, mark-renewed | You can add and renew an item on a device |
| 3 | **Date engine**, reminder generation, sweep, push | Full date test suite green, including property tests |
| 4 | i18n, country packs, currency and date formatting, RTL | App runs correctly in 3 locales |
| 5 | Email forwarding, extraction, confirmation screen, documents | A forwarded email becomes a confirmed item |
| 6 | Photo and file capture through the same path | — |
| 7 | Free limit, paywall, subscription plumbing, export, analytics | — |

**Critical:** the app is shippable at the end of Sprint 3, containing zero AI. Ship it to your fifty
testers there. Everything after is an accelerator on a product that already works.

---

## Chapter 35 — Prompting patterns that work

### Give constraints, not instructions

Weak: *"Build the list screen."*

Strong:
```
Build the list screen per ARCHITECTURE.md §Screens.
Constraints:
- Four urgency groups; empty groups are not rendered
- Sorted by date ascending within group, never by any other field
- All grouping logic in /lib/urgency as pure functions with tests — not in the component
- Renders from local cache; must appear on cold start with the network disabled
- All colours and spacing from tokens; no literals
- Every row accessible with a label that includes the urgency group
Do not add filtering, sorting controls, or a dashboard.
```

The final line matters as much as the rest.

### Make it write tests first for anything date-related

```
Before implementing advance(), write the full test suite from ARCHITECTURE.md
§Date engine edge cases, including the leap-year, month-end-drift and DST cases.
Show me the failing tests. Then implement until green.
```

### Ask for the decision log

```
Before you implement, list the three decisions you're about to make that you think
I'd most likely disagree with, and why you chose as you did.
```

This single prompt catches more drift than any amount of diff reading, because it surfaces the
judgement calls that don't look like anything in a diff.

### Force the refusal

```
If any part of this request contradicts ARCHITECTURE.md or appears in NOT_BUILDING.md,
stop and tell me instead of implementing it.
```

Include this whenever you are tired or in a hurry. Those are the sessions where scope creeps.

### Refactoring prompts

```
Review /features/items for architectural violations: business logic in components,
date arithmetic outside /lib/dates, hardcoded strings or tokens, direct Supabase
calls outside /services. List violations before fixing any of them.
```

Run this at the end of every second sprint. Twenty minutes; prevents months of decay.

---

## Chapter 36 — Reviewing the work

### What to look for in every diff

| Red flag | Why it matters |
|---|---|
| `new Date()` inside a component | Untestable; breaks on timezone change |
| `* 86400000` or `* 24 * 60 * 60 * 1000` | Day arithmetic in milliseconds — DST bug |
| A float holding money | Rounding defects |
| Colour or spacing literal | Token system bypassed |
| String literal in JSX | i18n bypassed |
| `any`, `as`, or `!` | Type safety bypassed |
| Supabase import outside `/services` | Layer violation |
| React import inside `/lib` | Domain purity violated |
| A `catch` that swallows | Silent failure in a reliability product |
| Optimistic update without rollback | Data appears saved when it isn't |

Write these into a lint config where possible. What can be automated should be.

### The end-of-sprint review

Ask for a `REVIEW.md` covering:

1. Scope: what was built vs what was asked
2. Architectural decisions made, and why
3. Anything contradicting `ARCHITECTURE.md`
4. Test coverage on `/lib`
5. Accessibility: contrast, labels, tap targets, dynamic type
6. Performance: cold start, list render at 200 items
7. What was deliberately not done

Then, personally, on a real device: add an item, kill the app, reopen it offline, confirm it's
there. Every sprint. That thirty-second ritual catches more real problems than any automated check.

---
---

# PART XI — TESTING AND RELEASE

---

## Chapter 37 — The testing pyramid for this product

Testing effort should be wildly asymmetric. The date engine gets obsessive coverage; the UI gets
smoke tests.

```
                  ▲
                  │   1 E2E happy path
                  │   ───────────────────
                  │   ~15 integration tests
                  │   (RLS, sweep, extraction contract)
                  │   ─────────────────────────────────
                  │   ~40 unit tests on /lib/urgency, /lib/money, /lib/validation
                  │   ─────────────────────────────────────────────────────────
                  │   200+ tests + property tests on /lib/dates  ★
                  └──────────────────────────────────────────────────────────►
```

That bottom row is not an exaggeration. It is the correct allocation for a product whose promise is
date correctness.

### Unit — `/lib` only

Pure functions, no mocks, fast. If a test needs a mock, the function isn't pure and belongs
elsewhere. Target: the entire suite runs in under three seconds so you run it constantly.

### Integration — the things that can silently break

1. **RLS adversarial test.** Authenticate as A, attempt every operation on B's rows across every
   table. Zero results, zero rows affected. This is the single most important integration test.
2. **Reminder sweep idempotency.** Run the sweep twice over the same window; assert exactly one
   send per reminder.
3. **Extraction contract.** Feed fifteen fixture documents through the real schema validation;
   assert every output parses or falls back cleanly. Use a stubbed model response — you are testing
   your contract, not the model.
4. **Mark-renewed cascade.** Renew an item; assert the date advanced, old reminders are cancelled,
   new ones exist, and an event was written.
5. **Account deletion.** Delete; assert items, events, reminders, documents and storage objects are
   all gone.

### E2E — one path, kept green

Sign up → onboard with two starter items → add a manual item → see it in the correct urgency group
→ mark it renewed → confirm the date advanced. Run in CI on every release branch. One test that
always passes is worth more than twenty flaky ones.

### Manual QA checklist — run before every release

- [ ] Cold start offline: list renders from cache
- [ ] Add item, force-quit, reopen: item present
- [ ] Device timezone changed: reminder times recomputed after prompt, not silently
- [ ] Device language set to a non-English locale: no untranslated strings, no truncation
- [ ] Device language set to an RTL locale: layout mirrors correctly
- [ ] Dynamic type at maximum: no overlap or clipping on any screen
- [ ] VoiceOver / TalkBack: every screen fully navigable
- [ ] Notification received on a locked device shows the useful text
- [ ] Notification inline action "Mark renewed" works without opening the app
- [ ] Extraction with the network throttled: times out gracefully into the manual form
- [ ] Free limit reached: paywall appears, existing items still fully functional
- [ ] Export produces a valid file; delete account genuinely removes everything

### The time-travel test harness

Build a debug-only screen that sets a fake "now" for the app and lets you fast-forward. Without it,
testing a 30-day reminder requires waiting 30 days. With it, you verify the entire reminder ladder
in two minutes. This is the highest-ROI piece of internal tooling in the project — build it in
Sprint 3.

---

## Chapter 38 — Release engineering

### Environments
- **Local** — Supabase local stack, seeded with multi-country fixtures
- **Staging** — a real project, real push, test store products, throwaway data
- **Production** — region-pinned, backups verified by actually restoring one

### Migrations
- Every schema change is a checked-in, numbered migration. Never a change made in a dashboard.
- Forward-only. Write the rollback as a new migration if you need one.
- Test every migration against a copy of production data before applying it.

### Release cadence
- Weekly to staging, fortnightly to production during build-out
- Monthly once stable — this is a utility, not a social app; users do not want churn
- Never ship on a Friday. Never ship the day before you travel.

### Feature flags

At minimum: `extraction_enabled`, `inbound_email_enabled`, `paywall_enabled`, `vision_enabled`.
Server-controlled. If your model provider has an outage, you flip one flag and the app degrades to
manual entry instead of throwing errors at every user.

### Monitoring — the four that matter

1. **Sweep health.** Did the reminder sweep run in the last 20 minutes, and did it clear its queue?
   Alert loudly if not. **This is your most critical alert** — a silently failed sweep means the
   product is not doing its one job, and no user will tell you.
2. **Extraction success rate and cost.** Daily. Catches provider degradation and cost surprises.
3. **Crash-free sessions.** Standard threshold, ≥99.5%.
4. **Push delivery rate.** A sudden drop means a certificate or token problem.

Alert on the first two to something that wakes you. The others can wait for morning.

### Backups
- Daily automated, 30-day retention minimum
- **Restore one, to a scratch project, once a quarter.** An untested backup is a hope.
- Document storage backed up separately; verify object counts match

---
---

# PART XII — LAUNCH, GROWTH AND MONEY

---

## Chapter 39 — Pricing

Two tiers. Never more. A five-column pricing page is a confession that you don't know who you're for.

| | Free | Plus |
|---|---|---|
| Tracked items | 10 | Unlimited |
| Reminders | Full ladder | Full ladder |
| Manual entry | ✓ | ✓ |
| Email forwarding | — | ✓ |
| Photo / file capture | — | ✓ |
| Document storage | — | ✓ |
| Export | ✓ | ✓ |
| Calendar export | — | ✓ |
| Household sharing (v2) | — | ✓ |

### Why the free tier is generous

Ten items is genuinely useful. That is deliberate. Your product has *delayed* value — the user
enters items today and gets paid back in six months. A stingy free tier prevents them ever reaching
the moment that proves the product works. Let them get there free, then charge them when they want
to track their fifteenth item or stop typing dates manually.

### Price points

Anchor on the annual plan. Price it at roughly the cost of a single missed late fee in the local
market — a number the user can evaluate instantly.

- Lead with annual; show monthly as the more expensive option per month
- Use store-level purchasing-power pricing tiers rather than one global price. A price that works
  in the UK is punitive in India and leaves money on the table in Switzerland.
- Never discount below the tier your first cohort paid, publicly. It punishes your believers.

### The paywall

Trigger it at the moment of demonstrated need, never on launch:
- Adding the 11th item
- Tapping "forward an email"
- Tapping "add a document"

Copy sells the outcome:

> **Never miss a renewal again.**
> Unlimited items, forward any document, and we'll read the dates for you.
> [Annual — best value] [Monthly]

Never "Unlock AI features." The user does not want AI. They want to not be caught out.

---

## Chapter 40 — Launch

### Sequence
1. **Private** — 50 concierge testers, manually onboarded, weeks -4 to 0
2. **Soft** — one country, one segment, invite links, weeks 1–4
3. **Public** — store listing live, content engine running, week 5+
4. **Second market** — after the first holds a D30 above target

Do not do a big-bang launch. This product's value is proven over a renewal cycle, not a demo. A
slow, retained cohort is worth more than a spike.

### Store listing

The first three lines are 90% of the conversion. Lead with the loss:

> **Renewly — Never Miss a Renewal**
> Insurance, road tax, warranties, passports, subscriptions. One list. Early warnings.
> Forward any renewal email and we'll read the date off it.

Screenshots: the list screen first, then the notification, then the confirmation screen. Do not lead
with onboarding. Users are evaluating whether the product solves their problem, not whether setup is
pleasant.

Keywords: renewal reminder, insurance expiry, warranty tracker, subscription tracker, road tax
reminder, document expiry, passport renewal. Localise keywords per market — this alone moves
installs meaningfully.

---

## Chapter 41 — Distribution

You will not out-spend anyone. You must out-specify them.

### The content engine

This product has an unusual advantage: **useful content writes itself and needs no product demo.**

**Format 1 — The forgotten list.** "Eleven things that expire that you've probably forgotten about."
Universally shareable, genuinely useful, works in every market with local variations. This is your
highest-performing format and you can produce a version per country pack.

**Format 2 — The cost of a miss.** "What actually happens when your insurance lapses for nine days."
Concrete, local, specific numbers. Searchable.

**Format 3 — Seasonal hooks.** Tax season, insurance renewal season, passport backlogs before
holiday periods, back-to-school. Four predictable spikes a year, per market.

**Format 4 — The country checklist.** "Everything a car owner in [market] must renew, and when."
This doubles as an SEO landing page *and* as your country-pack starter list. The same work feeds
both the product and the funnel.

**Format 5 — The screen recording.** Forward an email → watch it become a tracked item in four
seconds. Short, satisfying, obvious.

### Channels ranked for this product

1. **Search.** People actively search "when does road tax expire" and "insurance lapsed what
   happens." High intent, compounding, and your country checklists rank for it. This is your
   best channel and the most neglected by app founders.
2. **Communities.** Expat forums, car groups, landlord associations, local subreddits. Participate
   genuinely; mention the product only when it answers the question asked.
3. **Short video.** The forgotten-list format performs. The screen recording converts.
4. **Comparison and review sites.** Get listed everywhere. Boring, effective, permanent.
5. **Paid.** Only after you know your retention curve and payback period. Not before.

### The referral mechanic

The natural one: *"Track a renewal for someone else."* A user adds their partner's passport or their
parent's insurance and sends a reminder. That is genuinely useful, requires no incentive gimmick,
and introduces the product at a moment of demonstrated value. Build it in v2 alongside sharing.

---

## Chapter 42 — Metrics and the funnel

Not downloads. The funnel is:

```
Install
  ↓  ≥60%
First item added (same session)
  ↓  ≥40%
Five items added (week 1)
  ↓
First reminder received
  ↓  ≥50%   ★ the metric that matters
First reminder acted upon
  ↓  ≥30%
Day 30 active
  ↓
A full renewal cycle completed
  ↓  4-8%
Paid
```

### The targets

| Metric | Target | If below |
|---|---|---|
| First item, session 1 | ≥60% | Onboarding is too slow. Fix starter chips. |
| 5 items, week 1 | ≥40% | Capture friction. Prioritise forwarding. |
| Reminder action rate | ≥50% | **Existential.** Fix copy and timing before anything else. |
| D30 active | ≥30% | The value isn't landing. Check reminders are firing at all. |
| Free → paid | 4–8% | Paywall trigger is mistimed, or free tier is too generous |
| Annual churn | <20% | Investigate whether renewals are actually being caught |
| Extraction accuracy (date) | ≥90% | Preprocessing, not model choice |
| AI cost / ARPU | <20% | Architectural problem; move work to code |

### The events to instrument

```
onboarding_started · onboarding_completed · country_detected · starter_items_selected
first_item_added · item_added{source} · item_count_reached{5,10,20}
extraction_started · extraction_succeeded · extraction_corrected{field} · extraction_failed{reason}
reminder_scheduled · reminder_sent · reminder_delivered · reminder_opened · reminder_acted{action}
item_renewed{days_before_expiry} · item_snoozed · item_deleted
document_uploaded · document_viewed
free_limit_hit · paywall_viewed{trigger} · subscription_started{plan} · subscription_cancelled
export_used · account_deleted · notification_permission{granted|denied|revoked}
```

`item_renewed{days_before_expiry}` is the closest thing you have to a direct measure of value
delivered. If that number is consistently positive, the product is working. Put it on the wall.

### The one dashboard

Resist building analytics. One weekly view:

- New users, activated users, D7 and D30 cohort retention
- Reminders sent and action rate
- Items renewed before expiry — **the value metric**
- Extraction accuracy and cost per user
- Free → paid conversion and churn

Five numbers. Reviewed weekly. Everything else is procrastination with a spreadsheet.

---

## Chapter 43 — Operations

### Support

You will handle it personally for the first year, and you should. Expect three categories:

1. **"A date is wrong."** Treat every one as a P1 incident. Reproduce it, find whether it was
   extraction or the engine, fix, and tell the user what happened. This is the only bug class that
   destroys the product.
2. **"I didn't get a reminder."** Check delivery logs, permission state, quiet hours, and sweep
   health in that order. Usually it's permissions.
3. **Billing.** Store-mediated. Have a canned, generous refund policy — the goodwill costs less
   than the argument.

Publish a support email, answer within 24 hours, and keep a running document of every issue. At
fifty entries the patterns tell you what to build next, more reliably than any feature request
board.

### The weekly ritual

Ninety minutes, same time each week:

- [ ] Review the five dashboard numbers
- [ ] Read every support message from the week
- [ ] Check sweep health and any missed runs
- [ ] Check AI cost per user
- [ ] Read the five most-corrected extraction fields
- [ ] Publish one piece of content
- [ ] Update `NOT_BUILDING.md` with anything you said no to

That last item is the discipline that keeps the product alive.

---
---

# PART XIII — WHAT COMES AFTER

---

## Chapter 44 — The expansion sequence

Only after the core holds: D30 above target, reminder action rate above 50%, and a cohort that has
completed a full renewal cycle.

**v2 — Household sharing.** The most requested and most natural. Two adults, one shared set of
obligations, per-item assignment ("Dad handles the car"). Adds a permission model, which is real
complexity — which is exactly why it isn't in v1. It also roughly doubles willingness to pay and
halves churn, because leaving now requires two people to agree.

**v3 — Document intelligence.** You already store documents. Extract more: coverage amounts, excess,
policy terms. Then *"your cover dropped 15% at last renewal."* This deepens the moat without
crossing into advice, provided you state facts and never recommend.

**v4 — The renewal calendar.** Annual view, total annual obligation cost, cash-flow shape by month.
Purely derived from data you already hold, no new input required. Genuinely useful for planning.
Note the discipline: this is *presentation* of owned data, not a new data-collection surface.

**v5 — Provider awareness.** Typical renewal cycles by provider, typical lead times, known gotchas.
Aggregate, anonymised, opt-in. This is a real moat: it improves with scale and cannot be copied
without users.

**v6 — Light business tier.** Small landlords, freelancers, tiny firms. Same object, more items,
multi-user, export for accountants. Higher price, low incremental build.

### What stays on the no list, permanently

- Payments and auto-renewal — regulatory cliff, and it breaks neutrality
- Insurance broking or lead sale — the moment you monetise renewal data, you are no longer on the
  user's side, and the product's core asset is that you are
- Full expense tracking — a different product with a different loop
- A chat interface — the list is faster than a conversation for every task in this app

Revisit this list annually. Move something off it only with a written reason.

---

## Chapter 45 — What kills this, ranked

**1. Being wrong about a date.** Unrecoverable. One wrong reminder and the user's entire model of
the product collapses. This is why the date engine gets 200 tests and the AI never touches
arithmetic. Every P1 in this category gets a personal explanation to the affected user.

**2. Notification fatigue.** If it nags, it gets muted. A muted app in this category is deleted
within a quarter, because there is no other reason to open it. One digest a day, quiet hours,
per-item control, and a hard stop after the +7 overdue notice.

**3. Empty-state death.** A user with two items sees no value and forgets the app exists. The
starter-chip onboarding is the entire defence, and it is why Chapter 10 treats it as the most
important screen.

**4. Scope creep into fintech.** "Just add bill pay" turns a one-person app into a regulated
business with compliance costs that exceed your revenue. `NOT_BUILDING.md` is the guardrail.

**5. A privacy incident.** You hold passport dates and policy documents. One breach ends it. Data
minimisation, opt-in document storage, region pinning, no third-party SDKs.

**6. Building before validating.** Software is cheap; attention is not. Week 0 is not optional and
never will be.

**7. Founder boredom.** This product is deliberately dull. The work after launch is support,
content and small fixes — not architecture. Many founders abandon a working business because it
stopped being interesting. Know this in advance. The compounding happens in year two and three, and
only for people who are still there.

---

## Chapter 46 — The thirty-day plan, consolidated

| Days | Focus | Output |
|---|---|---|
| **-7 to 0** | Validation | 15 interviews, landing page live, 50 signups, concierge test running |
| **1–7** | Core, zero AI | Auth, onboarding, manual entry, list, detail, mark-renewed |
| **8–14** | The engine | Date engine with full tests, reminders, sweep, push. **Ship to testers.** |
| **15–18** | Global | i18n, 3 country packs, currency and date formatting, RTL check |
| **19–24** | Capture | Email forwarding, extraction, confirmation screen, documents |
| **25–28** | Money | Free limit, paywall, subscription plumbing, export |
| **29–30** | Polish | Manual QA checklist, store listing, first content pieces |

### The first real milestone

Not downloads. Not signups.

> **Twenty people who have each tracked five or more items and acted on at least one reminder.**

That proves the loop end to end: they trusted you with their data, you warned them in time, and they
acted. Everything after that is volume, and volume is a solvable problem.

---

## Chapter 47 — The closing principle

You are not building a productivity app. Productivity apps sell a feeling of control and are
abandoned when the feeling fades.

You are building an instrument that is correct about dates, and a notification that arrives early
enough to matter. The list is a means. The document storage is a means. The extraction is a
convenience. The product is the moment a person's phone tells them, thirty days out, that something
they'd forgotten is about to cost them money — and they fix it in one tap.

Protect that moment. Everything in this book serves it. Anything that doesn't, cut.

> **Renewly exists to stop people losing money to dates they forgot.**

---
---

# APPENDICES

---

## Appendix A — The Claude Code master prompt

````
# ROLE
You are the lead product engineer and technical architect for Renewly.
Work autonomously: plan, architect, implement, test, self-review. Ask only about true blockers.

# PRODUCT
Renewly tracks every date in your life that costs money if you miss it — and tells you before it does.
North Star (top of README.md): Renewly exists to stop people losing money to dates they forgot.

FEATURE GATE — apply to every feature:
"Does this prevent a missed date, or does it just give the user something else to maintain?"
If the latter, do not build it. Record refusals in NOT_BUILDING.md.

# MVP SCOPE
Auth · onboarding with country/locale/currency/timezone detection and starter items · manual item
creation · single list screen with urgency grouping · item detail · mark-renewed with cycle
roll-forward · reminder engine (offsets 180/90/60/30/7/1/day-of, per category) · sweep + push ·
email-forwarding capture with AI extraction · photo/file capture · mandatory confirmation screen ·
document storage · snooze · search · export CSV/ICS · free tier of 10 items · subscription
architecture with payments switchable off · first-party analytics.

# DO NOT BUILD
Bank/card integration · automatic payments · renewing on the user's behalf · price comparison or
broking · budgeting or expense analytics · household sharing (v2) · business accounts · desktop app ·
chatbot UI · social features · document editing · tax or legal advice · web dashboard · habit tracking.

# SCREENS (seven, no others)
Onboarding · List · Add item · Item detail · Capture · Confirmation · Settings.

# GLOBAL FROM COMMIT ONE
- All strings via i18n. Lint rule banning literals in JSX. English first, catalogue translation-ready.
- Money ALWAYS { amountMinor: int, currency: ISO-4217 }. Never float, never symbol in DB.
  Minor-unit exponent from a currency table (JPY=0, KWD=3), never hardcoded 100.
- expires_at is a DATE, not a timestamp. The item carries its own IANA timezone separately.
- Date parsing is locale-aware. Ambiguous dates (day<=12 and month<=12) are NEVER guessed —
  return both readings and make the user choose.
- Country packs are JSON keyed by ISO-3166 alpha-2. Adding a market = adding a file, never logic.
- RTL and dynamic type must not break any screen.

# ARCHITECTURE PRINCIPLES
- TypeScript strict, no `any`. Feature folders. No business logic in components.
- /lib is pure: no React, no Supabase, no I/O. Lint-enforced.
- No keys in the client. All AI server-side behind an ExtractionService interface.
- AI returns schema-validated JSON only. It never writes to the DB, never computes dates,
  never controls the UI.
- RLS on every table from day one, with an adversarial test.
- Reminders are materialised rows, not computed at query time. Sweep must be idempotent.
- Simple and reliable over clever.

# THE 90/10 RULE
Code owns: recurrence, scheduling, urgency, formatting, search, limits, all UI, notification text.
AI owns exactly one job: unstructured text → { title, expiresAt, amountMinor, currency, category,
provider, referenceNumber, confidence }. Confirmed by the user before any write.
Preprocess aggressively (strip HTML, quotes, signatures, boilerplate; select ±400 chars around
date/currency/keyword hits; cap 6000 chars). Hash and dedupe. Small model. Cap output tokens.
Log cost_micros per extraction. Always run a regex fallback and cross-check against the model.

# DATE ENGINE — the most important code in the project
Write tests BEFORE implementation. Must handle: month-end clamping (31 Jan + 1mo = 28/29 Feb);
no drift (advance from the original anchor day, not the clamped result); leap years; DST spring
gap (shift forward) and fall overlap (take the earlier); half-hour and 45-minute zones; +14 and
-11 offsets; southern-hemisphere DST; day arithmetic on CALENDAR days, never milliseconds;
repeated advance for long-lapsed items with a capped loop; dropping past offsets; deduping two
offsets on the same calendar day. Include property-based tests over random tuples.

# NOTIFICATIONS
One per user per day maximum; batch into a digest. Content: what, when, how much, what to do.
Inline actions: Mark renewed, Snooze, View. Quiet hours enforced, shift forward only. Stop after
the +7-day overdue notice. Request permission AFTER onboarding, with the reason shown.

# PRIVACY
Document storage is opt-in per item. In-app privacy screen in plain language. One-tap export and
one-tap real deletion. Region-pinned. Signed URLs with 60s expiry. No third-party analytics/ad SDKs.
Never log document contents or extracted text. Inbound email is the main attack surface: unguessable
rotatable token, size and MIME limits, strip HTML first, rate-limit, generic rejections.

# FIRST TASK — WRITE NO APPLICATION CODE
Produce ARCHITECTURE.md: system architecture · folder structure · schema + RLS policies ·
TypeScript domain types · API boundaries · ExtractionService interface · date engine
responsibilities and the full edge-case list you will test · i18n and country-pack design ·
security and privacy model · analytics events · MVP milestones · technical risks ·
what should NOT be built yet. Then stop and wait for approval.

# THEN — VERTICAL SLICES, TEST AFTER EACH
S1 auth → onboarding + locale detection → profile → schema + RLS
S2 manual item → list screen → detail → mark renewed
S3 date engine (tests first) → reminder generation → sweep → push   ← SHIPPABLE HERE, ZERO AI
S4 i18n → country packs → currency/date formatting → RTL
S5 email forwarding → extraction → confirmation screen → documents
S6 photo/file capture through the same path
S7 free limit → paywall → subscriptions → export → analytics

Rules: small slices; typecheck, lint and test after every feature; never silently change
architecture; explain decisions; never exceed MVP scope; if a request contradicts ARCHITECTURE.md
or appears in NOT_BUILDING.md, stop and tell me.

# DELIVERABLES
Running Expo app with multi-country seed data · exhaustive green date-engine tests · green
typecheck and lint · README.md leading with the North Star · ARCHITECTURE.md · NOT_BUILDING.md ·
a note on trade-offs and what was deliberately omitted.

Start with ARCHITECTURE.md.
````

---

## Appendix B — Session-opening prompt

```
Read ARCHITECTURE.md and NOT_BUILDING.md before doing anything.
This session: Sprint <n> — <one sentence>.
Scope: exactly <items>. Nothing else.
Before implementing, list the three decisions you're about to make that I'd most
likely disagree with, and why you chose as you did.
If anything here contradicts ARCHITECTURE.md or appears in NOT_BUILDING.md, stop and
tell me instead of implementing it.
When done: run typecheck, lint and tests, then summarise what changed, what you
decided, what you deliberately did not do, and anything that contradicted
ARCHITECTURE.md.
```

---

## Appendix C — The interview script

1. Walk me through everything in your life that has a renewal or expiry date.
2. Which of those did you have to think about in the last month?
3. Where does that information live right now?
4. Tell me about the last time you missed one. What happened?
5. What did it cost you? *(push for a number)*
6. How did you find out?
7. What did you set up afterwards to stop it happening again?
8. Did that still work three months later? *(the key question)*
9. Show me your spreadsheet / folder / calendar. *(the key moment)*
10. How do you get reminded today?
11. What do you do when a reminder arrives at a bad time?
12. When something auto-renews, how do you find out?
13. Have you paid for personal admin software? Which, and why did you stop?
14. What would have to be true for you to trust something with your passport and policy documents?
15. What would make you delete it within a week?
16. Who else should I talk to?

**Kill criterion, recorded before you start:** fewer than 6 of 15 describing a specific costed miss
means do not build this.

---

## Appendix D — Master checklist

**Foundations**
- [ ] Problem stated in one sentence without "organise"
- [ ] Segment chosen; three communities named
- [ ] Competitor sheet, 10+ rows, 200 reviews mined
- [ ] Bottom-up model built
- [ ] Twelve principles in README.md
- [ ] NOT_BUILDING.md created

**Validation**
- [ ] Kill criterion written before interviewing
- [ ] 15 interviews coded
- [ ] Landing page, 3 headline variants
- [ ] 50+ signups
- [ ] Concierge test, 4 weeks, 20+ people
- [ ] Go/no-go gate passed and dated

**Architecture**
- [ ] ARCHITECTURE.md reviewed against the Chapter 34 checklist
- [ ] expires_at is a DATE
- [ ] Money in minor units + currency code
- [ ] /lib is pure and lint-enforced
- [ ] RLS on every table + adversarial test
- [ ] Reminders materialised; sweep idempotent

**Date engine**
- [ ] Tests written before implementation
- [ ] Month-end clamp + no drift
- [ ] DST gap and overlap
- [ ] Unusual timezone offsets
- [ ] Calendar-day arithmetic, never milliseconds
- [ ] Property tests over random tuples
- [ ] Time-travel debug harness built

**Global**
- [ ] i18n from commit one; literal-string lint rule
- [ ] 3+ country packs
- [ ] Currency exponent table, not hardcoded 100
- [ ] Ambiguous dates surfaced, never guessed
- [ ] RTL and pseudo-localisation tested

**AI**
- [ ] Preprocessing pipeline with window selection
- [ ] Hash dedupe
- [ ] Zod validation, fallback on any violation
- [ ] Regex fallback always run and cross-checked
- [ ] Confirmation screen mandatory
- [ ] cost_micros logged; weekly review
- [ ] Server-side quota enforcement

**Notifications**
- [ ] All strings written before the system was built
- [ ] One digest per user per day
- [ ] Inline actions working
- [ ] Quiet hours; forward shift only
- [ ] Stop after +7 overdue
- [ ] Permission requested after onboarding, with reason
- [ ] Action rate instrumented

**Security & privacy**
- [ ] Document storage opt-in per item
- [ ] In-app privacy screen in plain language
- [ ] One-tap export and real deletion
- [ ] Signed URLs, 60s expiry
- [ ] Inbound email hardened
- [ ] No third-party SDKs
- [ ] Sub-processor list maintained

**Release**
- [ ] Manual QA checklist run
- [ ] Feature flags for every external dependency
- [ ] Sweep-health alert wired to something that wakes you
- [ ] Backup restored to a scratch project

**Launch**
- [ ] Two tiers only
- [ ] Paywall triggered at demonstrated need
- [ ] Store listing leads with the loss
- [ ] Country checklist content published per market
- [ ] Five-number dashboard live
- [ ] Weekly ritual scheduled

---

## Appendix E — Glossary

**Anchor day** — the original day-of-month an item was first set to, retained so monthly recurrence
doesn't drift after a short month.

**Calendar date** — a year/month/day with no time and no timezone. What an expiry actually is.

**Concierge test** — manually delivering the product's value by hand, before building it.

**Country pack** — a JSON file defining a market's starter items, categories, default offsets and
holidays. The unit of global expansion.

**Digest** — the single daily notification batching all of a user's due reminders.

**Extraction** — one AI call converting unstructured text into a candidate item.

**Item** — the single universal object: a thing with an expiry date, optionally an amount and a
cycle. The only domain object in the product.

**Minor units** — currency as an integer in its smallest denomination. 1,840.00 MYR = 184000.

**Offset** — days before expiry at which a reminder fires.

**Reminder ladder** — the ordered set of offsets for an item.

**Sweep** — the scheduled function that finds due reminders and dispatches them.

**Urgency group** — OVERDUE / NEXT 30 / NEXT 90 / LATER. Structural, not chromatic.

---

*End of the Renewly Global App Bible.*

*Renewly exists to stop people losing money to dates they forgot.*
