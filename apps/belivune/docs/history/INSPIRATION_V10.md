# Belivune v10 — thoughtful content, interactive learning and sourced voices

13 October 2026. Keeps existing audience and browser records. Version 9 remains in saved Site history; classic-v6 untouched.

## Delivered
- 22 FAQs with topic selection, text search and empty states on Explore and both landing entrypoints. Topics: onboarding, tarot, numerology, astrology, editorial rotation, privacy, motion, installation and proposed membership.
- Tarot learning studio: explore 22 Major Arcana, choose self/connection/work reflection lens, reveal an action and move it to the existing editable promise workflow. The learning tool does not redraw the saved daily card.
- Number studio: explore 1–9 and 11/22/33 with strengths, balance and a practical action. It is a labelled sandbox, separate from the calculated personal profile.
- Today: 32 original kindness, hope, perspective, self-compassion and practical-action cards. Original authorship is explicit, not attributed to famous people.
- Six sourced voice cards across music, fashion, art, sport, spiritual life and film/writing. Short excerpts and clearly distinguished summaries. No portraits or copyrighted tarot artwork reproduced.
- Native details-based reveals, source links, original-action handoffs and subtle entry animation. Existing app motion preference and OS reduced-motion respected.

## Rotation logic
Device local time: night 22:00–04:59, morning 05:00–11:59, afternoon 12:00–16:59, evening 17:00–21:59. Midnight changes the calendar day even within night.
Calendar ordinal uses UTC constructed from local year/month/day, preventing DST duration changes from shifting the day index. No birth data, API or tracking is used.
Original card = (dayOrdinal * 4 + slot) modulo 32; same-slot eight-day cycle.
Featured voice = (dayOrdinal + slot) modulo 6; same-slot six-day cycle.
Both differ from the following day's same-slot selection. Curated content eventually repeats, explicitly stated in FAQ. Saved tarot draw is independent and may repeat randomly.
Check once per minute while visible and on visibility return. When a reveal is open, focus is inside the card, or updates are paused, preserve the current reading and show a new-edition button. No mid-reading replacement or automatic focus shift.

## Source register / evidence boundaries
Reviewed 13 October 2026. URLs are linked within the cards.
- Taylor Swift: PEOPLE, 15 August 2025, reporting her 2009 MTV News interview. 14-word excerpt about 13. Personal lucky-number association, not proof she uses Belivune's numerology method. No success-causation claim.
  https://people.com/all-about-taylor-swifts-lucky-number-13-and-its-meaning-in-numerology-11791428
- Christian Dior: La Galerie Dior, The star. Archive describes fortune-teller consultations and lucky star. Short fashion/imagination quotation credited there to Dior by Dior (1958), explicitly contextualised separately from fortune-telling.
  https://www.galeriedior.com/en/mini-stories/letoile-porte-bonheur-emblematique-de-la-legende-dior-2
- Salvador Dalí and Gala: museum 2013 exhibition account documents his deck and her readings. Summary only; does not infer Dalí's personal belief or predictive benefit from creative work.
  https://thedali.org/exhibit/contemporary-magic-tarot-deck-art-project/
- Rafael Nadal: Vogue interview about Rafa. Short excerpt about focus. Explicitly preserves his rejection of a superstition explanation; not presented as astrology/numerology evidence.
  https://www.vogue.com/article/rafael-nadal-rafa-documentary
- 14th Dalai Lama: Office report of May 2013 Anwar Sadat Lecture. Eight-word compassion/self-confidence excerpt, labelled teaching rather than measured efficacy.
  https://www.dalailama.com/news/2013/the-anwar-sadat-lecture-for-peace-and-a-dialogue-about-sufism-and-buddhism-in-maryland-usa
- Shirley MacLaine: CBS News, Shirley MacLaine's Recent Lives, 16 May 2000. Brief summary of her publicly stated interests. No quotation and no attributed benefit.
  https://www.cbsnews.com/news/shirley-maclaines-recent-lives/
No person endorses Belivune. The suggested actions beneath these references are Belivune editorial content, not attributed recommendations from the public figures. No claim that belief alone caused achievement or that symbolic readings are validated predictions.

## Validation
New suite checks 370 consecutive days at five times/day for next-day non-repetition, time boundaries, source URLs/short excerpts, FAQ search and empty state, all 12 number action handoffs, tarot learning, safe rollover/pause, and landing-only mounting without app dependencies. Simulated DOM only.
Existing interaction regression suite passes. Static HTML ID and local assets checks pass; new JS syntax checks pass.
Actual-device visual, keyboard/screen-reader and motion quality checks still required. No browser tool available in this environment. No automatic content scraping or ongoing factual updates added; new editorial cards need source review before release.
