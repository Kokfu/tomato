# Owed phone A/Bs, places 12, 13, 14

Setup: frozen copy `dist-70c7068b` (production build of commit 70c7068b); phone K7ENW19708002130, Low preset, full resolution, `time=day&rain=off` in both arms, routes A, C, E, F, arm order on-1, off-1, off-2, on-2, p95 frame time in ms.
Run: one sitting, 2026-12-07 04:43 to 07:01 (log `owed-ab-2.log` in the session scratchpad), no restart, no failed arm.

## 12: pefix (place 12, Jalan Padungan east) 04:43:48 05:28:00

Folder: docs/realism/street-fix/perf-phone-12

```
| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 36.2 | 36.9 | 36.0 | 35.4 | 440 / 441 |
| C block loop | 32.9 | 33.3 | 32.8 | 32.8 | 520 / 520 |
| E central loop | 21.6 | 21.5 | 21.5 | 21.7 | 581 / 584 |
| F fast trunk | 20.4 | 20.4 | 20.5 | 20.6 | 151 / 153 |
median ms: on-1 17.8/16.9/16.7/16.7, on-2 17.4/16.9/16.7/16.7, off-1 17.8/16.8/16.7/16.7, off-2 17.5/16.9/16.7/16.7
```

Means (on / off, spread between the two runs on / off): A 36.55 / 35.70 (0.7 / 0.6); C 33.10 / 32.80 (0.4 / 0.0); E 21.55 / 21.60 (0.1 / 0.2); F 20.40 / 20.55 (0.0 / 0.1).

## 13: tafix (place 13, Jalan Tunku Abdul Rahman) 05:28:00 06:15:04

Folder: docs/realism/street-fix/perf-phone-13

```
| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 37.6 | 34.9 | 36.2 | 36.0 | 440 / 441 |
| C block loop | 32.8 | 33.0 | 33.3 | 33.1 | 519 / 520 |
| E central loop | 21.6 | 21.7 | 21.5 | 21.6 | 584 / 574 |
| F fast trunk | 20.7 | 20.9 | 20.4 | 20.6 | 151 / 146 |
median ms: on-1 17.3/16.9/16.7/16.7, on-2 17.4/16.9/16.7/16.7, off-1 17.4/17.0/16.7/16.7, off-2 17.6/16.8/16.7/16.7
```

Means (on / off, spread between the two runs on / off): A 36.25 / 36.10 (2.7 / 0.2); C 32.90 / 33.20 (0.2 / 0.2); E 21.65 / 21.55 (0.1 / 0.1); F 20.80 / 20.50 (0.2 / 0.2).

## 14: tmfix (place 14, east temples) 06:15:04 07:01:25

Folder: docs/realism/street-fix/perf-phone-14

```
| Route | on-1 | on-2 | off-1 | off-2 | most triangles on / off (thousand) |
|---|---|---|---|---|---|
| A stationary | 36.0 | 36.6 | 36.2 | 35.1 | 441 / 440 |
| C block loop | 32.8 | 32.7 | 32.6 | 32.7 | 519 / 521 |
| E central loop | 21.7 | 21.6 | 21.7 | 21.5 | 579 / 582 |
| F fast trunk | 20.6 | 21.1 | 20.8 | 20.4 | 156 / 145 |
median ms: on-1 17.6/16.8/16.7/16.7, on-2 17.4/16.9/16.7/16.7, off-1 17.1/16.9/16.7/16.7, off-2 17.5/16.9/16.7/16.7
```

Means (on / off, spread between the two runs on / off): A 36.30 / 35.65 (0.6 / 1.1); C 32.75 / 32.65 (0.1 / 0.1); E 21.65 / 21.60 (0.1 / 0.2); F 20.85 / 20.60 (0.5 / 0.4).

## Verdict (the coordinating session, after checking the arm files)

**No measurable change on the bench routes A, C, E, F for places 12, 13 and 14.**

- Routes C, E and F: the arms' means differ by 0.3 ms or less in every A/B, under the 0.5 ms floor (the largest, 0.3 ms on C and on F, change sign between the A/Bs).
- Route A (stationary): the default build's mean is higher by 0.85, 0.15 and 0.65 ms. The six "on" arms here are one unchanged build and span 34.9 to 37.6 ms on that route (2.7 ms inside the A/B of place 13 alone); the ten of the earlier series the same night (`perf-phone-7/OWED-AB-RESULTS.md`) spanned 34.7 to 37.3 ms. The differences are inside that drift, and the triangle counts on A are the same in both arms (440 / 441 thousand), so the places are not in that view.
- What this does not show: the cost of standing inside the three places. The triangle counts of the routes barely move between the arms, so the routes see little or nothing of Padungan east, Jalan Tunku Abdul Rahman's hotel side or the two temples. The Low-preset triangle increases at the places' own views (+1.1 to +11.0 %, desktop, in each place's NOTES.md) remain the only measure of that.

## Caveats

- No restart, no failed arm; all 12 arms ran in the one sitting.
- Start temperatures: in every arm that logged cooling lines the last cooling line before the run showed battery 37 or 38 C against the gate of 36 C (the gate on battery was never met; cpu and gpu were 39 to 41 C, inside the 42 C gate). Battery gate was effectively waived by the script every time, so all arms share the same slight excess. on-1 of place 12 logged no cooling line (phone was already cool at the start; its first thermal reading was battery 35, cpu cluster 46 to 48).
- Place 12 on-1 ran at about 20:44 UTC, battery 35 C, a little cooler than the other arms.
- Not checked: whether the "on" and "off" builds differ in anything beyond the flag, GPU frequency state, visual correctness of the arms, the phone's other tabs (left untouched).
