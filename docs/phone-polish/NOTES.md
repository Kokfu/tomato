# Phone polish: the faults EP found, and three browser tests that always failed

Branch `claude/phone-polish` (worktree `.claude/worktrees/ep`), cut from `night/city-realism-2` at `f8c4e68a`, 2026-12-24.
Everything here was checked in Edge's **emulated** phone. No real or virtual phone was used; the real-phone run of
`docs/economy/ep/NOTES.md` is still owed.

## The phone's screens

![before and after](before-after.jpg)

| Fault | Before | After |
|---|---|---|
| The highlighted row's description, grey on yellow (`button.primary` paints the row yellow, `.ph-sub` kept `--muted`) | contrast 1.19 | 10.72 (the button's own dark ink) |
| Home on a low, narrow page (360x495) | labels cut, 12 px too wide | fits; activities above, apps below, three across |
| Back and close | 34x34 px to a finger | 42x42 px to a finger, still drawn 34x34 |

- The highlight rule covers every `.ph-row.primary`, so two narrower copies of it (sleep and take, activities) are gone.
- The low-page rule needs a page at most 520 px high **and** 520 px wide. Sideways phones are wider and keep their layout.
- The larger touch area is an invisible edge in the phone head's own padding. The first row below keeps its whole height.

Checked with `tools/dev/phone-ui-check.ts` on builds from before and after, at 360x495, 360x800, 390x844, 844x390 and
800x360: after, every screen fits, every tap arrived, no page errors. Comparing the places of all buttons, only Home at
360x495 moved (the freight list at 390x844 also differed: its offers are random). The tool now has `--size=WxH`, scrolls to
a button before tapping it, checks every screen's title, and measures the area that answers a touch, not the drawn one.

`tests/e2e/phone-polish-touch.spec.ts` keeps this. On the old styles it fails at its first touch-area check (34 px). It
stops there, so its contrast and layout checks were not separately seen failing on the old styles; the table is their evidence.

## The three tests

**`driving.spec.ts:448` (R puts the car at a safe place): the test was wrong.** It pressed E (get in) and R (reset) inside one
frame. Logged in a failing run: E at 7 ms, R at 42 ms, "Back on the road" at 55 ms, then the first-time hint "Press T for
the phone..." at 59 ms on top of it. A passing run had a frame between the two keys. The car was put back correctly every
time; only the message was covered, and only for keys 35 ms apart. The test now waits for the hint before it presses R.

**`m6-life.spec.ts:119` (traffic on Low): the test was out of date.** Its list of meshes on Low lacked `life-vehicles-1` and
`-2`. Since "Street cars 4" (`2fef6fd8`, `docs/street-cars/NOTES.md`) the saloon and the SUV stand parked for hire on every
preset, so they need a mesh on Low too. The traffic itself is still two kinds, which the test still checks. Nothing in
`src/life/` was changed or needs to be.

**`gps.spec.ts:117` (choosing a destination): the test read too early.** The route is planned after the click and its hint is
drawn by the minimap's next update. The test now waits for the route, then two frames. Every check it made is still made.

## Checks run

- `npm run typecheck`: pass. `npm test`: 1045 of 1045.
- `driving.spec.ts:448`: 3 of 3. `m6-life.spec.ts:119`: 2 of 2 alone (an earlier try ran out of its 90 s while loading, before
  any check). `gps.spec.ts`, whole file: pass. The other tests in the driving and m6-life files were not run.
- Touch specs on `mobile-390`: 14 of 14 (phone-polish, econ-e0, e1a, e5b, e6b, e14, m7-play, n3-hud, nearby, passport,
  which-cat, career-profile). On `mobile-360`: 5 of 5 (phone-polish, econ-e0, e5b, e6b).
- No frame-time bench: the change is CSS on a closed panel and tests.

## For the integration session

- `m6-life.spec.ts:119` can leave HANDOFF's list of tests that fail on the base.
- The `mobile-360` run (13:57:33 to 13:59:34) overlapped the start of the n3-people lane's bench pair 1, because the script
  waited for the lock without taking it. That lane was told to measure the pair again.
