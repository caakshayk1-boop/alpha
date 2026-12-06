# @renewly/domain

Pure TypeScript, Zod and Temporal. All clocks are explicit; no persistence, network, UI or automatic save. Import from `@renewly/domain`.

## Contracts

- `ItemSchema` / `Item`: the architecture's camelCase Item with required nullable fields and append-only history. UUID IDs are supplied by callers. Dates are Gregorian `YYYY-MM-DD`, years 0001–9999; instants include an offset. Date-less items require `incomplete` status. Non-null amounts require a supported ISO currency.
- `PersistedItemsSchema`: `{version: 1, items: Item[]}`. Validate imports/storage before use. A future version requires an explicit migration.
- `validateCalendarDate(date: string): boolean`: strict real-date validation.
- `todayInZone(timezone: string, now: string): string`: local calendar date at an explicit instant.
- `daysBetween(today: string, date: string): number`: signed Gregorian day difference.
- `advance(date: string, months: number, anchorDay: number): string`: positive whole-month advancement, clamped using the original anchor (1–31).
- `renewItem(item: Item, today: string, occurredAt: string): Item`: immutable renewal strictly beyond today, with one `renewed` event. Uses cycle or custom `cycleMonths`, establishing anchor from existing expiry if absent. One-offs throw and require a new date or closure.
- `groupItems(items: Item[], today: string): ItemGroup[]`: five ordered groups: overdue (<0), next30 (0–30), next90 (31–90), later (>90), incomplete. Dismissed items excluded; date/title/id ordering, without mutating input.
- `parseMoney(input: string, currency: string, locale: string): number`: nonnegative safe minor units, exact BigInt arithmetic; locale grouping, decimal separators and localized digits. Optional matching currency token; rejects negatives, unsupported currencies, malformed grouping, excessive precision and overflow.
- `formatMoney(amountMinor: number, currency: string, locale: string): string`: localized currency, exact even at the safe-integer limit.
- `formatDate(date: string, locale: string): string`: localized Gregorian date without travel/timezone shifts.
- `generateReminders(item: Item, preferences: ReminderPreferences, now: string): Reminder[]`: future-only reminder plans with `{itemId, offsetDays, fireAt}`. Calendar-day subtraction happens in item timezone; overlaps choose earlier, gaps use first valid instant. Quiet intervals are start-inclusive/end-exclusive and move forward across midnight. Equal quiet endpoints disable quiet hours. Offset duplicates removed. Only active dated items produce plans.
- `extractCandidate(text: string, currencyHint: string | null): ExtractionCandidate`: validated review draft with `title`, `expiresAt`, `ambiguousDate: {text, options: string[]} | null`, `amountMinor`, `currency`, `category`, `provider`, `referenceNumber`, `notes`, and `requiresConfirmation: true`. Conservative regex recognizes ISO or four-digit-year numeric dates and explicit currency-code amounts. Ambiguous day/month dates leave expiry null and require selection. Unrecognized fields remain null; title falls back to “Untitled renewal”. It never returns an Item or saves anything.
- `countryPacks: Record<CountryCode, CountryPack>`: MY/SG/GB/AE/IN JSON suggestions, currency/locale/timezone and date-less starter templates. Suggestions are editable, not jurisdictional requirements.

Invalid inputs throw (except `validateCalendarDate`, which returns false). Caller chooses the actionable validation message. Run `npm run test --workspace=@renewly/domain` and `npm run typecheck --workspace=@renewly/domain` after the root workspace install.
