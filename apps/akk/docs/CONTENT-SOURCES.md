# Content sources

Inspected on 2026-11-29.

- https://askakshay.com/: public bio, experience, six tools, twelve essays, two books, service offerings, case studies, LinkedIn, Instagram, email and WhatsApp.
- Its newsletter script names https://marginnotes.beehiiv.com/subscribe as the working signup path. The new page links there directly without a failing API request or false subscription success.
- App READMEs and deployment configs: ApexPro, Tripwire, Alpha, Belivune, Daywell, Tempo, Renewly. Beta products are called web previews. Alpha uses the current reachable alpha.askakshay.com address; the configured alphavision address did not resolve during the initial check.
- Local project icons copied from their existing public assets; no external assets from Marc Lou's site reused.
- Geist variable font copied from the existing ApexPro public font (SIL Open Font License, https://github.com/vercel/geist-font).
- Monogram and typographic book covers are original, not claims of a supplied photograph or reproductions of original book artwork.
- The inventory chart counts records in src/data.js. It is not revenue, adoption, launch history, health or investment performance.
- Research and personal tracker links open their existing sites. This portfolio reads no localStorage from those origins and requests no personal data.

## 2026-11-30 feature expansion

- marclou.com public HTML: contribution calendar; newsletter archive; social posts; video; health metrics; travel map. Public inspiration attribution removed from AKK at the owner's request; this development reference remains private to the source.
- https://github.com/users/caakshayk1-boop/contributions: 366 daily public aggregate counts, reconciled to GitHub's 2,502 total at capture. `src/activity.json` records source and capture time. No repository contents or private authenticated API queried. `npm run refresh:activity` validates a new snapshot and retains the prior one on failure; rebuild and deploy to publish an update. UI always displays the capture date; no claim of a live feed.
- https://marginnotes.beehiiv.com/ and /feed returned an automated-access challenge. Newsletter section links to the publisher's archive and signup; no unverified issue titles, subscriber counts or dates added.
- Existing Ask Akshay homepage supplies Margin Notes' case/framework/chart format and sponsor link, plus LinkedIn and Instagram destinations. Social section opens these profiles; it is not an invented post feed.
- Project detail disclosures reuse existing `detail` fields. Tool finder recommendations reference existing catalogue destinations. Reading search filters the twelve already sourced essays.
- Health readings, travel location/history, project revenue, video URLs and social engagement were not supplied or inferred. Existing wellbeing trackers remain available at their own origins.
- Saved project IDs stay under `akk:saved`; `akk:theme` is preserved. Privacy copy explains both. No changes to other apps, APIs or personal records.

### Reference feature coverage

| Reference capability | AKK implementation |
| --- | --- |
| Portfolio dashboard | Existing exact catalogue counts and category chart |
| Detailed startup cards | Project destination, category, status, detail disclosure and local save |
| GitHub calendar | Dated public snapshot, year / 13-week ranges, inspectable days, keyboard navigation |
| Newsletter | Dedicated signup, publisher archive and sponsorship links |
| Writing archive | Twelve essays, search, topic filter, expand/collapse and business cases |
| Social posts | Verified profile destinations; no unsupported post/engagement claims |
| Books | Existing guides and free sample destination |
| Health | Existing private tracker shortcuts, no public personal readings |
| Revenue, video, travel | Await supplied public sources |

Additional AKK functionality: saved project view, project sorting, question-based tool finder, active section navigation, persistent theme, accessible empty states.

## 2026-12-01 completion

Recovered the interrupted feature expansion and retained its dated 2026-11-30 GitHub snapshot. Restored the ordinary essay archive link for visitors without JavaScript, corrected save/unsave feedback when storage is unavailable, and fixed paragraph spacing in the newsletter. Calendar navigation assertions now derive from the current snapshot instead of a fixed date. Build, responsive interaction, accessibility and visual review results are recorded in BUILD-LOG.md.
