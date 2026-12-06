# Hacker News — author reference, not a paste-ready submission

Important exception to the requested paste-ready format: HN's current guidelines prohibit generated and AI-edited text. Write the final post and replies yourself from the facts below; do not paste these drafts or use them as text to lightly paraphrase. Show HN also requires something readers can try. The owner-private deployment is not ready for Show HN.

Sources: https://news.ycombinator.com/newsguidelines.html and https://news.ycombinator.com/showhn.html (checked 29 Oct 2026).

## Requested title pattern / working reference
Show HN: Tempo – Browser-local workout planning and movement lessons

URL field: {{PUBLIC_DEMO_URL}}. Use a direct working demo, not a signup-only waitlist.

## First-comment reference draft — rewrite independently
Why I built it: {{FOUNDER_MOTIVATION}}

Tempo combines a rule-based home-workout planner, 20 movement lessons and a timed session journal. The existing implementation is buildless HTML, CSS and vanilla JavaScript. State is stored in localStorage, the timer uses elapsed timestamps, and the diagrams are SVG position sketches. There is no model inference or API requirement for plan generation.

I added a short starting-point preview before the detailed suitability setup. The pricing flow is a local test harness, not payment processing; the current beta remains free. Optional diagnostics record funnel events on the device and can be exported.

The hard parts are preserving state while consolidating the old global overrides, keeping exercise filters consistent when preferences change, and separating a commercial experiment from actual entitlement security. A local flag is not a paywall. Another unfinished part is qualified review of exercise guidance.

The areas I'd like scrutinised are state migration, timer behavior around suspension, and whether the quick preview is useful enough to justify the extra step. I don't have verified retention or outcome evidence to claim yet.

## Assets checklist
- A directly usable signed-out demo.
- A concise architecture diagram or source excerpt showing filtering and local state, with no secrets.
- Actual mobile walkthrough; label any test receipts as simulated.
- Document storage limitations and professional review status.
- If you choose to disclose source, verify ownership/license first; no public repository exists in the supplied launch facts.

## Posting time
Fri 6 Nov 2026, 10:00 PM MYT; remain available 10:00–10:30 PM. This is a practical US-hours overlap hypothesis, not a ranking prediction. Post once; don't ask others to upvote or comment, and don't delete/repost for attention.

## Three likely comments — factual reply notes to write yourself
1. “Why no framework?” — Explain the current buildless implementation, no package/install step, and the maintenance downside of layered global overrides. Do not claim measured performance superiority.
2. “LocalStorage isn't account security.” — Agree. The current gate is host-provided; client-side test receipts are not billing entitlements. Server identity, receipts and cloud isolation are pending.
3. “Why put a paywall in front of a demo?” — The public beta keeps Free access; the hard-gate experiment is isolated. A working no-purchase demo is a prerequisite for Show HN.
