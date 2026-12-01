# AKK design

Reference: marclou.com, inspected in-browser 2026-11-29. This is a separate visual system from ApexPro.

White ground, near-black text, Geist variable, muted secondary labels, rounded outlined cards, quiet hover states. Desktop: sticky 300px personal profile at left, 64px gap, flexible project workspace at right; capped at 1240px. At smaller widths the profile becomes the page header and cards collapse to a single column. The profile's name is 30px, section headings 16px, card names 16px, descriptions 14px. All colors and font roles live in tokens.css.

The signature is a compact interactive inventory chart, derived from the exact catalog rather than invented revenue. Project cards use real names and descriptions; category filters and search expose all content. Further down: trackers, tools, writing, books and ways to work together. All content is server-rendered and useful without JavaScript. Hash links and query filters remain shareable.

User's explicit reference overrides generic skill prescriptions for floating navigation, oversize hero, sales-page FAQ, default template layout and scroll choreography. Astryx library template supplies filtering and empty-state architecture; the reference supplies the frame. No gratuitous entrances. Reduced motion disables hover movement and smooth scrolling. Native links, visible focus, semantic headings and accessible search/filter controls.

## Collection extensions, 2026-12-01

Project details use native disclosures; saves are local shortcuts with an explicit storage-unavailable status. The tool finder belongs between the collection overview and projects. Reading keeps flat rows, topic/search controls, and a plain archive destination usable without JavaScript. Newsletter and social sections use existing verified destinations. The activity calendar is a dated public snapshot with a single tab stop for days, arrow-key navigation, and an internally scrollable grid on phones. No new palette, typeface, or motion system was introduced.

Finish review: checked desktop, tablet and phone layouts, both appearances, contribution inspection, saved/empty states, and the newsletter handoff. Corrected paragraph display in the new sections so subscription guidance and sponsorship remain separate. Existing local icons and generated typographic share art retain their provenance in CONTENT-SOURCES.md and tools/social.mjs.
