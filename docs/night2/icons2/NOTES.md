# Icons round 2: the event calendar, outfit fixes, smoke haze

Quick wins Q1-Q3 of `reports/Kuching viral sights and river life.md`, all under the existing `icons` flag
(`?icons=0` = none of it). Round 1 is in `docs/night2/icons/NOTES.md`.

## What changed
- **Q1 Event table** (`src/world/icons/calendar.ts`, beside `OUTFIT_WINDOWS`): 36 events from the report's timed-event
  calendar, each with an id, a date rule (daily, weekdays, nth / first / last weekday of a month, dated ranges, yearly
  ranges, or undated), solar hours (`to` past 24 runs into the next day: the New Year countdown 16:00-02:00), the place
  (OSM ids where mapped) and the streets it closes, and the report's confidence (V / S / U / I; mixed cases in a
  comment). Lookup: `activeEvents(date, hour)`, `eventsOn(date)`, `eventOnDate(e, date)`, `pageEvents(hour)`. Data only:
  no visuals yet. Lunar events are dated for 2026 only (a lunar lookup is needed for other years); the Tua Pek Kong
  procession is undated (U). Works with `?date=`; tests stay on the fixed date 2026-11-28 (cruises and durian season).
- **Q2 Outfits** (`src/world/landmarks/padungan.ts`, `calendar.ts`):
  - Deepavali: a **sari** as well as the lights: saffron skirt with a gold border, maroon top and sleeves, the draped end
    across the body, marigold garlands, a gold head band and forehead ornament. **Verified**: the Borneo Post article of
    9 Oct 2025 was read in full and its two photographs looked at (not saved): the cat is "adorned in a colourful sari",
    maroon top, saffron/orange lower drape, orange marigold garlands, gold head jewellery, under a lit marigold arch.
    Shapes and exact colours: Approximate. The arch is not built (the red frame with lights stands in).
  - Deepavali windows start 11 days ahead: 9 Oct 2025 (Verified), 28 Oct 2026 and 18 Oct 2027 (Approximate, same lead).
  - **Gawai: extended to 21 Jun for 2026 only** (other years keep 15 Jun). Why: Gawai is celebrated through June and the
    city's Gawai day, the Niti Daun parade, was Sat 20 Jun 2026, so undressing the cat the week before it would look
    wrong; no source says how long the cat stays dressed, so this is a choice, labelled Approximate.
  - **Cat Festival**: the confirmed edition is 26-28 Sep 2025 at the Waterfront (Cat Parade Sat 27 Sep night, by the
    bridge). It is in the event table with those dates only; the old "2-4 Oct" listing is not used. No tracked code or
    doc used the old date (it appears only in the untracked research report, left as it is).
- **Q3 Smoke haze**: a weather state separate from the humid haze and the rain. `withSmoke(phase, s)` in `dayCycle.ts`
  (thicker haze x2.6, yellow sun at 55 %, fainter stars, no rain clouds) and, in `WorldManager.applyLight`, the sky dome,
  clouds and fog lerp to a milky yellow-grey. `Life` thins walkers by 55 % and traffic by 25 %. On from 15 Aug to
  30 Sep by date (`SMOKE_SEASON`), or forced with `?smokeHaze=1|0`; `world.setSmoke(s)` for tests. At smoke 0 the phase
  object is returned untouched and the dome step is skipped, so a normal day is unchanged (unit-tested).
  Basis: haze postponed the state National Day event (22 Aug 2026), moved Malaysia Day indoors, and cut the Food Fair's
  worst night to 14,648 visitors (Borneo Post 29 Aug 2026, V; Malay Mail, The Vibes, Bernama, S). Every year and the
  exact days: Approximate (haze comes in some years only).

## Files
`src/world/icons/calendar.ts`, `src/world/dayCycle.ts`, `src/world/WorldManager.ts`, `src/life/Life.ts`,
`src/world/landmarks/padungan.ts`, `docs/FLAGS.md`, `tests/unit/icons.test.ts` (+5 tests), `tests/e2e/icons.spec.ts`
(+1), `tools/dev/icons2-views.json`, shots in `docs/night2/icons2/`.

## Shots
`before/` = `?date=2026-08-22&smokeHaze=0`, `after/` = `?date=2026-08-22` (same build, same cameras,
`tools/dev/icons2-views.json`). Outfits: `before/outfits/gawai-2026-06-20-*` (`catOutfit=none`, what the old window gave
on parade day) vs `after/outfits/gawai-2026-06-20-*`; Deepavali before = round 1's lights-only shot, after =
`?date=2025-10-09`. Sheet: `outfits-before-after.jpg`.

## Budget
No new draw call, material or shader program. The haze is uniform and colour changes only. The sari adds triangles to
the Great Cat's merged mesh only while it is worn: 1,470 -> 2,348 (+878; chunk `6_2` about +2.7 %, plus the
existing 1,080 bulbs). Phone bench not run.

## Checks
`npm run typecheck`; `npm test` 344/344; e2e in Edge: `icons.spec.ts` 4/4, m6-daynight, m6-life, m5-padungan,
shader-prep 10/10. These ran on port 5176 through a scratch copy of the Playwright config: another session's
worktree (`.claude/worktrees/perf-south-p1-4a3ec5`) holds port 5174, and a first run against it tested that
checkout's code, not this one.

## Not verified
- Whether the cat stays dressed to 21 Jun (Gawai), the 2026/2027 Deepavali dressing dates, and every event's exact hours
  where the report says "afternoon", "night" or similar (marked in comments).
- Haze in years other than 2026.
