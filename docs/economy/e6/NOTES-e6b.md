# E6b: the photo hunt (PLAN_ECONOMY.md E6, photo part)

Opus 5.5 High, 2026-12-11, commit `72e76fde` on branch `claude/econ-e6b-photo-65c57b` (local, not merged) from `e470a470` (night/city-realism-2 after E11b), run
in parallel with E6a (courier rounds), E6c (tour guide) and E7 (time trials), each in its own worktree. Flag `photo`
(reserved since E0; now read). No phone in this session: EP's phone check covers it.

**Done when** (plan): a landmark photographed from a valid place pays once; a second shot pays nothing; one from behind a
building is refused. All three hold, in the unit test on the real map and in the game (`tests/e2e/econ-e6b.spec.ts`).

## What the player sees

- The phone's home screen has a sixth app, **Camera** ("4 of 27 landmarks"; the fifth when Home is off). Upright the
  six apps make two rows of three, as the five did. Sideways the apps share the phone with the activities, half its
  width each: six in a row would leave an app 38 px (narrower than "Vehicles"; this broke the `fits` check of six
  earlier touch specs in the first regression run), so they make two rows of three as low as the activity buttons
  beside them, icon and name in a line, the amounts left to the phone's head and the apps' screens
  (`shots/mobile-*-home-sideways.png`).
- The **Camera** screen: "4 of 27 landmarks photographed"; **Open the camera** ("Aim at a landmark, then the shutter or
  C"; on a touch screen "..., then press the shutter"); the sets, each "3 of 8 · RM 20.00 bonus" (a ✓ and "RM 20.00
  paid" once done); "Not yet photographed": the five nearest landmarks not in the album, each "240 m · Directions" (a
  tap routes the GPS at the wheel, or a walking route on foot, and closes the phone); the rule: "RM 5.00 a landmark, the
  first time it is photographed; RM 20.00 for a set (RM 10.00 for 3 at night, 2 in the rain). Close enough, in frame and
  not behind a building."
- **Open the camera** closes the phone and lays a **viewfinder** over the game: four frame corners and a centre ring,
  a subject line, and a column with the count ("4/27"), the round shutter and a close button. Only the buttons take
  the pointer: the view still turns (mouse, drag, touch) and the player still walks or drives, in third or first person.
  - The subject line, four times a second (distance and framing only, no ray): "Square Tower · 120 m", "... · in the
    album", "Fort Margherita · 520 m: too far (within 450 m)", "... : too close", or "No landmark in frame".
  - The shutter (the button, or **C** on a keyboard; with the pointer locked, C is the way) flashes the screen white and
    says, in the game's toast:
    - "Photo of Tua Pek Kong Temple: +RM 5.00. 1 of 27 in the album." (and, when it applies, "A night shot: 1 of 3 for
      Kuching by night." / "A rain shot: ..." / "The museums complete: RM 20.00 bonus.");
    - "Tua Pek Kong Temple is already in the album: nothing paid." (or "... again, at night: nothing paid for the
      landmark." when it counts toward the night or rain set);
    - "Tua Pek Kong Temple is behind a building from here: find a clear view.";
    - "Too far from Fort Margherita (620 m): get within 450 m." / "Too close to X: step back.";
    - "No landmark in frame. Aim at one of the city’s landmarks."
  - It closes with its button, when the phone is opened, and whenever the phone could not be (a menu, the map, OP mode).
- Wallet: income "Photographs" (E0's `photo` category, which Gameplay-04's light studies also pay into).
- On a touch screen, upright: the subject line left of centre above the crosshair, the shutter column on the right under
  the map's buttons, clear of the joystick, the jump and run buttons and every driving control; sideways: the shutter row
  at the top centre, the subject line under it (`shots/`).

## Rules (`src/play/photo.ts`, pure; `photoDesk.ts` the glue; `src/ui/Viewfinder.ts` the overlay)

- **Targets**: the public landmarks of the map (`isPublicLandmark`, the ones a job may name: 27 of the 34 in
  landmarks.json; the plan's "33" counted before the businesses were left out; no mall, market or food court). Each has
  a half-size `r`, a height and a distance band `near`-`far` (`SIZE` in photo.ts, by id, from the map and the hero-place
  models, rounded; a landmark not listed takes its kind's size). The bands let the classic shots count: Fort Margherita
  (450 m), the Astana (500 m) and the DUN (600 m) from the Waterfront across the river; the Cat Statue only from 80 m;
  streets, parks and the Waterfront from anywhere on them (`near` 0); otherwise `near` is `photo.nearM` (6 m).
- **The photo check**, `inView(target, eye, dir, ray?, frameDeg?)`, in this order (cheapest first):
  1. the distance band (ground distance from the eye to the landmark's point);
  2. the framing: the bearing to the landmark's point is within `photo.frameDeg` (18 degrees) of the frame's centre, plus
     the angle its own size takes up at that distance (`atan(r / d)`); bearing only (on the ground): the pitch of the
     view does not count;
  3. only when `ray` is given, the line of sight: three rays from the eye, to the landmark's centre and to half its size
     either side of it (across the line of sight), at the height the camera aims at (half the landmark's height above
     the terrain). One that reaches the landmark counts; a ray that meets something within `r + 2` m of the landmark's
     point has met the landmark itself (its walls, or what stands on its site).
- **The line of sight** is `CollisionWorld.sightLine` (new): `rayWalls`'s test, but over every loaded chunk the segment
  crosses (a shot may be hundreds of metres long; `rayWalls` looks at the 3x3 chunks round its midpoint) with 64 m of
  margin, against buildings only: props, five-foot-way dressing, movable obstacles and outlines under 3 x 3 m (lamp
  posts, trunks, bins) are seen past; the ray passes over a building lower than it. Unloaded chunks count as clear.
- **The shutter** (`shoot`): the targets in frame and in their band, nearest the centre first; up to three are tested
  for line of sight; the subject is the first in sight that is not yet in the album, else the first in sight (it pays
  nothing). None: the reason of the first one blocked, else of the nearest one in frame that is too near or too far (by
  at most 1.5 times its farthest shot; farther off it is not mentioned).
- **Paying** (`collect`): `photo.landmark` RM 5 the first time a landmark is photographed, nothing after. A set
  completed pays its bonus once (the paid sets are kept, so a set that later gains a landmark never pays twice):
  - The old town (8): the Waterfront, Square Tower, Old Courthouse, Main Bazaar, Carpenter Street, India Street, Jalan
    Gambier, the Textile Museum: `photo.setBonus` RM 20;
  - Places of worship (6): Tua Pek Kong, Hiang Thian Siang Ti, the City Mosque, the Floating Mosque, St Thomas', St
    Joseph's: RM 20;
  - Across the river (5): Fort Margherita, the Astana, the DUN, the Darul Hana Bridge, the Orchid Garden: RM 20;
  - The museums (4): Borneo Cultures, Sarawak Museum, Chinese History, Textile: RM 20;
  - Kuching by night: `photo.nightShots` (3) landmarks photographed from `nightFrom` 19:00 to `nightTo` 06:00:
    `photo.smallSetBonus` RM 10;
  - In the rain: `photo.rainShots` (2) landmarks photographed in rain of `rainFrom` (0.25) or more: RM 10.
  A landmark already in the album, shot again at night or in the rain, counts toward those two sets (and pays only when
  that completes one). Five landmarks are in no set (Jalan Padungan, the Cat Statue, Padang Merdeka, Reservoir Park,
  the Satok Bridge): they pay their RM 5. A listed landmark the map lacks is left out of its set.
- **No image** is made or stored, no mesh, material or shader program: the viewfinder is DOM and CSS, the flash a CSS
  animation. The hint is a loop of 27 bearings four times a second while the viewfinder is open (0.01 ms); rays only on
  the shutter (at most 9; the unit test measures a whole shutter on the real map well under 20 ms, typically under 1).
- `economy.json` `photo` gains `smallSetBonus`, `nightShots`, `rainShots`, `nightFrom`, `nightTo`, `rainFrom`,
  `frameDeg`, `nearM` (`economy.ts` checks a small set is no dearer than a set). `artwork` (RM 3) stays unused: the
  game has no public artworks as places yet (the plan's 16 `tourism=artwork`, the cat statues among them, are a
  follow-up; the plan's cat-statue set waits on them).

## Save

- New save v2 field **`album`**: `{ shots, night, rain, sets }` (landmark ids; the sets paid). Not the reserved
  `photos`: Gameplay-04's light studies and studio prints already fill that with their own keys (`study:...`,
  `plate:...`, `print:river`), and E6c's gate "5 landmarks photographed" must not count those.
- `readAlbum` (called by `parseSave2`): absent (every save from before E6b), damaged or of the wrong type: an empty album;
  ids checked by the save's id rule, repeats dropped, at most 200 a list and 32 sets; unknown fields dropped. Version 1
  migrated: an empty album. Unit-tested (a real pre-E6b v2 value; damaged values; v1), and in e2e: a pre-E6b save loads
  with an empty album, and the album survives a reload.

## For E6c and later (the reusable photo check)

```ts
// src/play/photo.ts
inView(target: PhotoTarget, eye: Vec3, dir: Vec3, ray?: SightRay, frameDeg?: number): ViewCheck
// PhotoTarget = { id, name, x, z, y /* aim height */, r /* half-size */, near, far }  (photoTargets(landmarks, ground))
// Vec3 = { x, y, z }; dir any length (only its bearing on the ground counts)
// SightRay = (ox, oy, oz, dx, dy, dz) => t in (0, 1], 1 clear: pass (...a) => world.collision.sightLine(...a)
// ViewCheck = { ok, why: 'ok' | 'far' | 'near' | 'frame' | 'blocked', dist, off, allowed }
```

- Without `ray` it is distance and framing only (cheap enough for every frame); rays are cast only when it is given.
- Any `{ x, z, y, r, near, far }` is a target: a tour stop (E6c) can test "a stop in view of the landmark" with
  `inView(target, { x, y: ground + 1.6, z }, toward the landmark, ray)` (the bearing then always frames it, so the check
  is the band and the sight line); the wedding shoot (IDEAS_ROUND2 idea 13) can frame a couple as a small target
  (`r` 1, `y` 1.5 m above the ground) with the same call, and `conditions(hour, rain)` for its golden-light bonus.
- "Landmarks photographed" (the tour's gate, `unlocks.tourPhotos`) is `book.album.shots.length` (or the count of ids
  among the targets). A note with this was left for E6c in the shared notes folder on 2026-12-11.

## Numbers for E8 (`node tools/dev/earn-rate.ts docs/economy/e6/earn-rate-e6b.json`, the `photo` block)

Every public landmark photographed once, in nearest-first order by road from the Waterfront, 30 s a shot
(`PHOTO_SECONDS`: stop, step out, aim), paid as the game pays; the night and rain sets left out (they depend on the
hour and the weather). Two bounds: driven to each landmark's point (`driveToEach`), and shot from where the car stands
when it is within three quarters of the landmark's farthest shot (`fromTheBand`; sight lines not tested). The Darul Hana
Bridge and the DUN have no road within reach: shot from the Waterfront in both.

| | driven to each | from the band |
|---|---|---|
| paid (27 landmarks + 4 sets) | RM 215 | RM 215 |
| minutes | 79.2 | 57.3 |
| RM a minute (vs the median of five, 2.0) | **2.71 (1.36x)** | **3.75 (1.88x)** |
| first half / second half of the hunt | 1.97 / 3.72 | 2.57 / 5.62 |

- A shot as a hop to the nearest other landmark: median **2.73 RM a minute (1.36x)**, from 0.77 (the far-flung ones:
  the Satok Bridge, Jalan Padungan's east end, St Joseph's) to 7.03 (the old town's neighbours).
- One-off: the whole hunt with the night and rain sets is RM 235: 1.34 times a first hour's earnings (section 3: RM
  150-200), 6 % of 20 hours' (RM 4,000): the plan's share for one-off photo and medal money is 5 %.
- Prices kept at the plan's (RM 5 a landmark, RM 20 a set) and the small sets at half a set (RM 10). **Findings for
  E8:** while hunting, the photo hunt pays 1.36-1.88x the median (over the 1.5x rule from the band), but it is one-off
  and ends; the old town's landmarks are 30-60 s apart, so a player who walks the old town collects RM 100+ in its
  first 20 minutes; with E6c's gate (5 landmarks) that is also the way into tours. Not tuned further: E8 owns balance.

## Tests

- Unit `tests/unit/econ-e6b-photo.test.ts` (11): the targets (public landmarks only, bands, no business); `inView`
  (band, framing by size, blocked, a hit on the landmark itself, one ray of three, no ray cast before band and framing
  pass); **the real map** (a CollisionWorld of the 222 chunks round the landmarks): every public landmark can be
  photographed from open ground somewhere and is hidden by a building from somewhere (36 bearings x 5 distances); the
  **Done-when** at Tua Pek Kong Temple (from behind the row 30 m north: refused, "blocked"; 30 m east on the street:
  RM 5; again: RM 0); the classic shots of Fort Margherita and the DUN from the Waterfront by the Square Tower; the
  shutter's choice and reasons (and the 1.5x limit); the sets (bonus once, night and rain, a landmark again at night, a
  set's missing landmark); night hours across midnight and rain; the save (round trip, pre-E6b v2, damaged, v1); the
  tuning checks; the cost of the hint and of a shutter on the real map.
- e2e `tests/e2e/econ-e6b.spec.ts` (desktop-1920, 3): the Done-when in the game, on foot in first person (the Camera
  app's screen, the viewfinder, refused from behind the row, RM 5 from the street, nothing the second time by the
  shutter button, the close button, the Wallet's Photographs line, the album in `k3d.save2`, a reload keeps it and pays
  nothing again); at 21:00 the last museum (the set's bonus, a night shot; nothing in frame first); `?photo=0` and
  `?econ=0` (no Camera app, no viewfinder, no desk).
- e2e `tests/e2e/econ-e6b-touch.spec.ts` (mobile-390, mobile-360): the Camera app a full-size tap target; its screen and
  the home screen with nothing wider than the phone, upright and sideways; the viewfinder's parts inside the window and
  over none of the HUD and touch controls, on foot and at the wheel, upright and sideways; the shutter and close button
  take the tap themselves; a tap on the shutter collects the temple (and, from the car in Jalan China, Carpenter Street);
  no new shader program on foot or at the wheel.
- `econ-e0.spec.ts`'s pinned home-screen app list gains Camera (appended).

## Results (2026-12-11)

- `npm run typecheck` clean; `npm test` **862/862** (econ-e6b-photo 11/11).
- e2e: `econ-e6b` desktop-1920 **3/3**; `econ-e6b-touch` mobile-390 and mobile-360 **2/2**.
- Regressions (one clean run each, host shared with three other economy sessions' e2e and benches):
  - every `*touch*` spec on mobile-390 and mobile-360: **68/68** (29 min). The first run found the six apps sideways
    overflowing the phone by 3 px (`fits` in econ-e0/e1b/e2a/e2b/e5a/e5b-touch): fixed (above) and the E6b touch spec
    now checks the home screen sideways too.
  - desktop-1920: econ-e0 to e5b, e11a, e11b, e6b, gameplay, driving, ui, garage-purchase, street-cars, m7-play, gps:
    73/82 under load (the CPU at 87-100 %: streaming speeds, toasts covered by "Loading the next area…", 30 s waits);
    the 9 alone: 7 pass; the 2 left fail on base `e470a470` too:
    - `econ-e11a` "the queue at the Arrival Hall": "Loading the next area…" covers the head-of-queue toast (base: the
      same failure);
    - `m7-play` "any parked vehicle can be taken": the ambient vehicle run into does not halt (`halt` 0). E6b 3/3 fail,
      base 3/3 pass from a `git archive` copy, but base fails 2/2 too once `data-src/osm`, `dem` and `overture` are
      linked into it as they are in this worktree: the environment, not E6b (the spec runs with `?econ=0`, where the
      photo desk is not even made).
  - `econ-e0.spec.ts` (pinned app list, Camera appended) passes.
- Bundle: index 1,749.66 kB (gzip 585.87 kB) against base 1,736.68 kB: **+13.0 kB** (gzip about +4.3 kB).
- **Desktop bench** (`docs/economy/e6/bench/`, `summary.txt`; drive-bench A and B, medium, 2 runs each (cold, warm),
  production builds through `vite preview` on port 4181, under the bench lock): 10 runs in two sets, base / E6b / E6b /
  base / E6b / base, then E6b / base / base / E6b. The host was busy with other sessions' e2e during the first set (CPU
  77 % falling to 21 % before each run; every run faster than the one before it, base or not), so those p95s follow the
  load, not the build. On a quiet host (≤ 25 % before the run: runs 5, 6, 8, 9, 10), p95 in ms:

  | | A cold | B cold | A warm | B warm |
  |---|---|---|---|---|
  | base (runs 6, 8, 9) | 22.9 / 29.5 / 24.2 | 24.4 / 27.7 / 23.6 | 25.2 / 25.2 / 24.2 | 23.8 / 27.6 / 24.0 |
  | E6b (runs 5, 10) | 27.0 / 23.6 | 27.5 / 23.2 | 27.6 / 22.8 | 26.5 / 24.2 |
  | mean E6b - base | -0.2 | +0.1 | +0.3 | +0.2 |
  | back to back, run 10 - run 9 | -0.6 | -0.4 | -1.4 | +0.2 |

  Within the 1 ms noise line: **no cost found**, as expected (nothing runs while the viewfinder is closed; no mesh,
  material or program). No shader compile during any scenario; run 10 has 88 programs to the others' 87 (a depth
  program with uv, compiled before the scenarios, as programs at ready vary 81-83 with the ambient life spawned). No
  flag-off pairs: the means agree.
- No phone in this session: EP.

## Pitfalls

- `photos` in save v2 was reserved for this in E0, but Gameplay-04's light studies and studio prints use it for their
  own keys: the album is a field of its own.
- `rayWalls` only looks at the 3x3 chunks round its segment's midpoint: fine for a camera boom, not for a 450 m shot.
  `sightLine` walks every chunk the segment's box touches (64 m margin: a building is kept by one chunk but may reach
  into the next).
- An e2e that checks a shot's toast must set `play.invited = true` (test set-up only): Gameplay-04's one-time "Tap the
  phone for Nearby activities" toast comes 4 s into play and replaced a shot's result (mobile-390, 1 run in 3).
- `page.reload()` aborts requests in flight: `watch()` records them as errors; check the errors before the reload and
  clear them after it.
- With the pointer locked (desktop, after a click on the game) the shutter button cannot be clicked: C is the shutter.
- The touch layout: on a phone held upright the right edge holds the map's buttons (to y 340) and the jump/run or the
  driving controls (from y 540-660); the subject line and the shutter column live in the band between. Results use the
  game's toast, which each layout already places, rather than a note of the viewfinder's own.
- A fresh worktree needs `node_modules` and `data-src/osm` (+ `dem`, `overture`) linked (junctions) before the unit tests
  run; remove them with `cmd /c rmdir` before removing the worktree.

## Left

- EP: the phone check of the Camera app and the viewfinder on the real phone, by touch (no phone in this session).
- The plan's public artworks (`tourism=artwork`, RM 3) and the cat-statue set: the artworks are not places in the game
  data yet.
- E6c: the tour's stops can call `inView` (above); its gate reads `album.shots`.
- E8: the findings above.
- The landmarks' sizes are rounded by hand (`SIZE`); a landmark model's own footprint could give `r` exactly.
