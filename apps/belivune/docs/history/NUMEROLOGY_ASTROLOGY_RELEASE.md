# Belivune — Numerology depth and astrology release

13 October 2026. This supersedes older statements that astrology is unimplemented. It is a private prototype, not a professional chart certification or native/public launch.

## Implemented
- Birth-date numerology retains method birth-date-1.0 and its prior results. Each number has a detailed symbolic overview, strengths to explore, imbalances, relationship/work prompts and a reflection question.
- Optional Latin A–Z name numerology adds expression, soul urge, personality and maturity. Mapping cycles 1–9; AEIOU are vowels, Y is a consonant. 11/22/33 are retained when reached. Non-Latin/diacritic inputs are rejected with an explanation; users can choose a spelling rather than receiving silent transliteration. Empty vowel/consonant subsets produce no number.
- Twelve-month and nine-year maps are calendar reflection themes, not forecasts. Personal year changes on 1 January.
- Western tropical astrology calculates Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune and Pluto using Astronomy Engine 2.1.19. App logic and original interpretations are Belivune's; the underlying library is third-party MIT code.
- Known birth time: apparent geocentric true-ecliptic-of-date longitude, sign/degree, motion direction, five major aspect types, rising sign and whole-sign houses when coordinates permit. Aspect orbs: 6° for conjunction/square/trine/opposition and 4° for sextile.
- IANA timezone conversion uses browser Intl historical data. Nonexistent clock times are rejected; repeated times require a matching explicit UTC offset. It does not infer timezone from coordinates. Users must verify custom combinations. City presets use approximate city centres.
- Unknown birth time: noon wheel clearly labelled illustrative; possible signs sampled at 49 instants over the local day. No exact degrees, retrograde labels, aspects or houses are presented as birth results. The export omits exact assumed positions. Boundary sampling is not a guarantee that every brief crossing is captured.
- Rising uses the eastern ecliptic/horizon intersection through documented coordinate rotations. Whole-sign houses begin at 0° of the rising sign. Houses/ascendant withheld for missing coordinates or |latitude| >= 66° pending polar validation.
- Each planet has a symbolic interpretation, balance prompt and practical reflection. A chart wheel, aspect descriptions, all house meanings, source/method panel, JSON export and journal handoff work.

## Data and costs
Astrology inputs and chart, and the optional numerology name, stay in tab memory only. Reload clears them. Clear astrology inputs removes the chart and form state; the global local-data reset clears transient astrology too. Birth-date numerology retains its separate explicit opt-in persistence. General saved-data export covers stored state; astrology has a separate chart export. No API or LLM receives birth details. There are no per-reading fees for this implementation. Hosting, development, review and support still have costs.

The prior Swiss Ephemeris professional licence discussion describes an optional future alternative. No Swiss Ephemeris code ships in this release, and no licence purchase is needed for the shipped MIT engine. Preserve the MIT licence file and upstream copyright notice.

## Dependency provenance
Upstream: https://github.com/cosinekitty/astronomy
Reference: https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md
Licence: https://github.com/cosinekitty/astronomy/blob/master/LICENSE
Retrieved 13 October 2026. Upstream source/js/package.json reports 2.1.19.
Vendored file SHA256: d1b3ab4b86aa409f78c0f0d95162a847496cba7e938eb6f4712cf9c1c45f4a2e
Local: dist/vendor/astronomy-2.1.19.min.js and ASTRONOMY-LICENSE.txt.

## Tests and limitations
Run node tests/numerology.cjs; node tests/astro.cjs; TZ=Asia/Kuala_Lumpur node tests/app-interactions.cjs. These cover calculation conventions, name sums, valid/invalid dates, leap dates, clock gaps/folds, offset disambiguation, UTC date rollover, unknown time, missing/polar coordinates, local form flow and existing features. Simulated DOM is not browser/device certification.

No sidereal/Vedic chart, ayanamsa, dashas, divisional charts, transit forecast, synastry, nodes, Chiron, relocation chart or professional doctrinal guidance is provided. Independent cultural/editorial review and broad reference-chart validation are required before paid distribution. Interpretations are symbolic, not scientifically established predictions. Never imply astronomical accuracy validates life predictions.

## Continue with Claude Code / Codex
Read this release note before older bluebook status tables. Preserve the live Site identity and local records. Run the tests, then validate actual iPhone/Android date/time controls, IANA input errors, modal keyboard focus, long reports, 320px width, dark theme and reduced motion. Expand city lookup only with licensed data and explicit timezone/location validation. Do not add prediction guarantees, paid remedies or guessed birth times. Keep model calculations independent from editorial interpretation.

## Independent numerical comparison
Five UTC reference cases (1950, 1992, 2000, 2020 and 2024; northern/southern/equatorial locations) were compared locally against Swiss Ephemeris through a temporary pyswisseph installation using its Moshier calculations. All ten planetary longitudes and the rising angle passed a 0.03° tolerance. Maximum observed planetary difference was approximately 0.0043°; rising differences were below 0.00004°. The numeric fixtures are in tests/astro-fixtures.json. The temporary reference library is not in the repository or deployment. This limited cross-check validates these fixtures, not every date/location or astrological interpretation.
