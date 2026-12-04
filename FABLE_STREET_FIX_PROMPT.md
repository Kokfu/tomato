# Fable 5.2 High, overnight: fix streets and buildings to match real photos

Paste this into a new session running **Fable 5.2 High**. The owner is asleep while this runs: do not stop to ask.
Work down the priority list, commit each finished place locally, and leave a clear report for the morning.

**First, set up your own worktree** (skip if the session already started in one cut from `night/city-realism-2`):
from `C:\New Project Kuching`, create a worktree on a new branch `claude/street-fix` cut from `night/city-realism-2`
(the commit that adds `docs/research/street-photos/` or later), e.g. with the EnterWorktree tool or
`git worktree add -b claude/street-fix ..\Kuching3D-street-fix night/city-realism-2`, and do all work there.
Never commit to `night/city-realism-2` or `main` directly.

## Goal

The owner found many streets and buildings that do not look like the real Kuching, **starting with the shophouse
row opposite the waterfront (Main Bazaar)**, "and all". Real-photo references for the whole city were collected
on 2026-12-05 into `docs/research/street-photos/` (read its `README.md` first: it has the headline findings and the
list of places with no photo). Use them to make the game match reality, place by place, in the order below.

The folder is committed on `night/city-realism-2`, so it is in your worktree. When a photo is shipped in the game's
reference panel, copy only that downscaled photo to `public/reference/` with its manifest entry.

## The references

| file | area |
|---|---|
| `docs/research/street-photos/01-main-bazaar-waterfront.md` | Main Bazaar lot by lot, west to east, and the waterfront opposite |
| `02-old-town-core.md` | Gambier, India St, Carpenter St, Jalan China, Ewe Hai, Wayang, Temple, Khoo Hun Yeang, Tun Abang Haji Openg, Padang Merdeka |
| `03-padungan-east.md` | Padungan, Tunku Abdul Rahman, Song Thian Cheok, Abell, Ban Hock, Pending, Ellis, Rock, Tabuan, Kenyalang |
| `04-west-north-bank.md` | Satok, Kubah Ria, Haji Taha, Kulas, the north-bank kampungs, Petra Jaya |
| `05-south-suburbs.md` | 3rd Mile / Penrissen, Stutong, Tabuan Jaya, Simpang Tiga, Tun Jugah, Saradise, airport road |
| `img/` | the photos themselves (licensed, attributed in the files). **Open and look at them**; do not work from the text alone |

Each fact in these files is labelled Verified from photo / Verified from text / Approximate, and cites its photo.
Some Commons photos are listed as "not downloaded (Commons rate limit)": fetch them (one at a time, a few
seconds apart, generic User-Agent) when a place you are fixing needs them.
They were written by Sonnet agents: check a fact against its photo before you build on it, and where the text and
the photo disagree, the photo wins. Source rules are in `docs/MAP_SOURCES.md`: shapes, sizes and positions come from
OSM / Overture / licensed photos; **never Google imagery** of any kind.

## Priority order

1. **Main Bazaar shophouse row** (`docs/night/m5-main-bazaar-waterfront.md`, the V9 arcade in `src/world/district/`,
   the lot table and V5 kit in `src/v5/`). Today all 71 lots are "Approximate, facade by rule". Replace the rule with
   the researched lot table: storeys, facade family, colours, arcade form, upper windows, roof/parapet, corner
   buildings, side-lane openings. Upgrade each lot's status to Verified / Verified form where a photo supports it,
   and keep the honest label where it does not. Signs only where a name is verified.
   Known from the research: most lots are **three** storeys (the game has 49 two-storey / 22 three-storey: the wrong
   way round); a different saturated colour per lot; parapets hide the roofs; a few modern lots (a concrete
   louvre-screen block, a glass curtain wall); the road is two one-way carriageways with a grass median,
   black-and-white kerbs and nose-in parking; the Ewe Hai lane meets the row near No. ~43–45; Kelvin Gallery is near
   No. ~66, not No. 32; the white gabled hall at the west end is the Sarawak Steamship Co. building. Nos 1–24 have no
   photo: keep them Approximate, but move their rule toward what the photographed lots show.
2. **The waterfront opposite Main Bazaar**: promenade paving, railing, lamps, trees, kiosks, the tensile canopies and
   food kiosks that are still "Not built", the jetties, the Chinese History Museum and Square Tower surroundings.
3. **The rest of the old town core** (file 02), shophouse streets first.
4. **Padungan and the east** (file 03).
5. **West, north bank and south** (files 04 and 05): these are mostly generator-made. Look for the 2–3 *systemic*
   differences that cover the most city (e.g. shop-office storeys and signboard bands, kampung house typology, road
   cross-sections and drains) and fix them in the generators (classifier and row atlas, StreetEdges, HeritageRow,
   the V5 kit), each behind one new flag listed in `docs/FLAGS.md`.

Go as far down the list as the night allows. A finished, verified place is worth more than three half-done ones.

## Method, per place

1. **See the gap first.** Take game shots from the cameras of the reference photos (`tools/dev/shots.ts` with `cam`
   views, or `tools/dev/photo-match.mts --points=` for the Mapillary ones), put them side by side with the photos,
   and write a short gap list: what is wrong, how wrong, how much of the place it covers. Save it under
   `docs/realism/street-fix/<place>/GAPS.md` with the pairs.
2. **Fix** the biggest gaps. Hand-built places (priorities 1–4) are fixed in place, in the default mode, following the
   `kuching-district` skill (lot table, verified/approximate labels, shared kit and atlases, no new material per lot,
   five-foot ways walkable, generic chunk building hidden under the section). Generator fixes (priority 5) go behind a
   flag.
3. **Prove it.** The same cameras after the fix, side by side with the photo (before | after | photo). Score each pair
   1–5 before and after, and write why. Use `tools/dev/blind-pair.ts` for the generator fixes.
4. **Verify** with the `kuching-verify` skill (typecheck, unit, targeted e2e in Edge, build, perf). Budgets: about
   +12 % triangles in the place's chunks and no draw-call explosion. Phone budget p95 ≤ 33 ms: if the Huawei is
   connected, run `tools/dev/phone-bench.sh` on routes A/C/E/F (balanced pairs; first check no other session is
   benching: `Get-CimInstance Win32_Process` for `drive-bench`). If it is not connected, run the desktop bench and
   write "phone A/B owed" in the notes.
5. **Close out** with the `kuching-milestone` skill: notes in `docs/realism/street-fix/<place>/NOTES.md`, the
   reference photos used recorded in `public/reference/manifest.json` (ship only downscaled copies with attribution),
   and a **local commit** on the worktree branch. Then the next place.

## Morning report

Keep `docs/realism/street-fix/PROGRESS.md` up to date after every place: what was fixed, before/after scores, the
contact sheet, budgets, commits, what is left and what you could not settle (facts the photos do not show). The
owner reads this first. **Do not merge or push**: the owner approves both.

## Rules and pitfalls

- At the start, ask the app to keep the computer awake (`mcp__ccd_host__request_keep_awake`).
- Hand off at about 60 % context: commit, update PROGRESS.md, then hand the rest to a new Fable 5.2 High session
  with a brief that names PROGRESS.md, the branch and the next place.
- Other sessions (the economy line) may run on their own branches. Leave `src/play/`, `economy.json` and the save
  format alone.
- Use subagents for wide searches and mechanical shot-taking (Sonnet is fine for those); keep the design and the
  judging yourself.
- Worktrees have no `node_modules`. Junction in the main checkout's copy, and also `data-src/osm` for the landmark
  tests. Remove the junctions with `cmd /c rmdir`.
- Before you touch data, re-pin the chunk digests and hashes on the old data, so that test changes stay explainable.
- A mesh without a `normal` attribute renders black at High (GTAO).
- If the in-app browser pane is hidden, the game stops rendering. Take shots with `tools/dev/shots.ts` and a `cam`
  view. `?view=x,y,z,yaw,pitch,fov` takes radians, and a yaw of 0 faces south.
- A stale e2e server on port 5174 or leftover vite child processes give false results. Kill them first.
- Layout tests overwrite `docs/screenshots`; don't treat those as your before shots.
- Unit test U1.4 (`tests/unit/char-p5.test.ts`) is flaky under load. Rerun it alone before calling it a regression.
- Desktop triangle counts are noisy; trust the phone bench for cost.
