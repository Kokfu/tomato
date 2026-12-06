# Owed phone A/Bs of street-fix places 11, 6, 7, 8, 9

Build: frozen copy `dist-e7044a61` (the production build of commit e7044a61, so places 12 to 14 are not in it). Phone K7ENW19708002130 over adb/CDP, Low preset, full resolution, `time=day&rain=off` pinned in both arms, routes A, C, E, F in one page per arm, arm order on-1, off-1, off-2, on-2. 'on' is the default build, 'off' adds the `=0` diagnostic. Numbers are p95 frame time in ms. Times are local PC time, 2026-12-07.

Route A is stationary. Frame times are quantised near 16.7 / 33.3 ms, so a p95 on A can jump by about 1 ms between runs for reasons unrelated to the flag; the flag direction flips between A/Bs 9, 11 (default faster) and 10 (default slower).

## ctfix: `?ctfix=0`: place 11, the Cat Column junction and the Great Cat's garden

- Folder: `docs/realism/street-fix/perf-phone-7`
- Start 00:32:45, end 01:26:52


| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 35.6 | 35.2 | 35.1 | 35.6 | 440 / 440 |
| C block loop | 32.8 | 32.8 | 32.9 | 32.8 | 522 / 522 |
| E central loop | 21.7 | 21.7 | 21.5 | 21.5 | 574 / 575 |
| F fast trunk | 20.4 | 20.8 | 20.8 | 20.1 | 141 / 141 |
median ms: on-1 17.7/17.0/16.7/16.7, on-2 17.7/16.8/16.7/16.7, off-1 17.7/16.8/16.7/16.7, off-2 17.4/16.9/16.7/16.7


Verdict: No measurable change on any route (largest between-arm difference 0.2 ms on route E, within the 0.4 to 0.7 ms spread between repeats).

## wyfix: `?wyfix=0`: place 6

- Folder: `docs/realism/street-fix/perf-phone-8`
- Start 01:26:52, end 02:19:44


| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 35.7 | 35.4 | 34.2 | 36.0 | 440 / 440 |
| C block loop | 33.1 | 33.2 | 32.8 | 33.1 | 519 / 522 |
| E central loop | 21.3 | 21.5 | 21.4 | 21.7 | 572 / 578 |
| F fast trunk | 20.4 | 20.7 | 20.6 | 20.2 | 159 / 153 |
median ms: on-1 17.8/16.9/16.7/16.7, on-2 17.5/16.9/16.7/16.7, off-1 17.8/16.8/16.7/16.7, off-2 17.8/16.8/16.7/16.6


Verdict: No measurable change on any route (largest between-arm difference 0.45 ms on route A, against a 1.8 ms spread between the two off runs).

## infix: `?infix=0`: place 7

- Folder: `docs/realism/street-fix/perf-phone-9`
- Start 02:19:44, end 03:07:08


| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 35.3 | 35.0 | 36.4 | 36.4 | 440 / 440 |
| C block loop | 32.9 | 32.8 | 32.9 | 33.2 | 520 / 521 |
| E central loop | 21.8 | 21.5 | 21.5 | 21.6 | 577 / 575 |
| F fast trunk | 20.7 | 20.8 | 20.7 | 20.6 | 146 / 155 |
median ms: on-1 17.6/16.8/16.7/16.7, on-2 17.5/16.8/16.7/16.7, off-1 17.5/16.8/16.7/16.7, off-2 18.2/16.8/16.7/16.7


Verdict: Route A (stationary): default build 35.15 ms vs diagnostic-off 36.4 ms, so the default is 1.25 ms faster, outside the 0.3 ms and 0.0 ms spreads between repeats; routes C, E, F show no measurable change (differences 0.1 to 0.2 ms). The triangle counts on route A are identical (440k both), so the difference is not explained by geometry.

## gbfix: `?gbfix=0`: place 8, Jalan Gambier

- Folder: `docs/realism/street-fix/perf-phone-10`
- Start 03:07:08, end 03:53:17


| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 36.7 | 37.3 | 35.9 | 35.6 | 440 / 440 |
| C block loop | 32.9 | 32.6 | 32.6 | 33.2 | 523 / 524 |
| E central loop | 21.8 | 21.2 | 21.8 | 21.8 | 575 / 576 |
| F fast trunk | 20.7 | 20.6 | 20.5 | 20.7 | 155 / 153 |
median ms: on-1 17.7/16.8/16.7/16.7, on-2 17.5/16.8/16.7/16.6, off-1 17.4/16.9/16.7/16.7, off-2 17.9/16.8/16.7/16.7


Verdict: Route A (stationary): default build 37.0 ms vs diagnostic-off 35.75 ms, so the default is 1.25 ms slower, outside the 0.6 ms and 0.3 ms spreads between repeats; routes C, E, F show no measurable change (differences 0.15 to 0.3 ms). Triangle counts on route A are identical (440k both).

## bgfix: `?bgfix=0`: place 9, Bishopsgate

- Folder: `docs/realism/street-fix/perf-phone-11`
- Start 03:53:17, end 04:38:53


| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 35.1 | 34.7 | 36.3 | 36.3 | 440 / 440 |
| C block loop | 32.7 | 32.5 | 32.8 | 32.9 | 521 / 519 |
| E central loop | 21.6 | 21.6 | 21.5 | 21.3 | 573 / 573 |
| F fast trunk | 20.6 | 20.7 | 20.8 | 20.7 | 146 / 140 |
median ms: on-1 17.8/16.9/16.7/16.7, on-2 17.6/16.9/16.7/16.7, off-1 17.3/17.0/16.7/16.7, off-2 17.6/16.8/16.7/16.7


Verdict: Route A (stationary): default build 34.9 ms vs diagnostic-off 36.3 ms, so the default is 1.4 ms faster, outside the 0.4 ms and 0.0 ms spreads between repeats; routes C, E, F show no measurable change (differences 0.1 to 0.3 ms). Triangle counts on route A are identical (440k both).

## Reading of route A across the five A/Bs (the coordinating session, after checking the arm files)

The ten "on" arms are the same build with the same address, measured ten times in one night. Their route A p95 runs from 34.7 to 37.3 ms (35.6, 35.2, 35.7, 35.4, 35.3, 35.0, 36.7, 37.3, 35.1, 34.7), a 2.6 ms span with nothing changed; the ten "off" arms run from 34.2 to 36.4 ms. Means: on 35.6 ms, off 35.8 ms. The 1.25 to 1.4 ms differences on route A in the A/Bs of places 7, 8 and 9 are smaller than that span, change sign from one A/B to the next, and come with identical triangle counts, so they are drift of the stationary route's p95 between sittings (it sits on the 33.3 ms step), not the places. The two repeats of an arm inside one A/B agree more closely than sittings an hour apart do, which is why the within-arm spread alone understates the noise on this route.

**Verdict for all five places (11, 6, 7, 8, 9): no measurable change on the bench routes A, C, E, F.** The same ten runs give the default build's p95 on this phone tonight: A 34.7 to 37.3, C 32.5 to 33.2, E 21.2 to 21.8, F 20.4 to 20.8 ms.

Not verified: that each `=0` parameter changed the scene on the phone (the address was passed by the bench driver; the triangle counts on C, E and F differ by a few thousand between arms, which also happens between two "on" runs).

## Caveats
- The first launch of the series (00:23 to about 00:31) failed: the phone screen was on the lock screen, so the first arm's page never became ready (300 s timeout, no results). I stopped that run by process id, unlocked the phone, closed the stray tab, deleted the two partial perf-phone-7 files and restarted from A/B 1. All five A/Bs listed above come from the second start (00:32:45 onward); each is four arms from one sitting. No A/B was restarted after that.
- Start temperatures per arm: battery 36 C or lower in every arm; big cores 39 to 43 C at the recorded start. The very first arm (7 on-1) recorded cluster0 43 C, one degree over the 42 C core gate at the moment of the reading, with battery 32 C; all other arms started at 42 C or lower.
- Nothing was skipped. No screen-off, adb drop or timeout happened during the second run.
- Diagnostic flags may change nothing on route A because the A scene's triangle counts are identical on and off, so the A differences in A/Bs 9, 10 and 11 cannot be attributed to the places by geometry; they are reported as measured.
