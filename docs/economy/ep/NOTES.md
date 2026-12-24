# EP notes: the phone check of the whole economy line

Branch `lane-ep/phone` (worktree `.claude/worktrees/ep`), cut from `night/city-realism-2` at `685b08f7`. Builds: baseline
`D:/Projects/tomato-builds/baseline` (`d8436b16`) and `D:/Projects/tomato-builds/ep-tip` (`685b08f7`, built 2026-12-24).

## Status: checked on a VIRTUAL phone. The real-phone run is still OWED.

On 2026-12-24 the owner chose a virtual phone for this check, because the real one was not available. It answers "do the
screens fit and take touches", "does the game load and play" and "does the economy cost more than the same build without
it, on that device". It does **not** show that a real phone is smooth, and no number below may be set beside the phone table
in `docs/boss/baseline.md`.

## Results on the virtual phone

Device: MirrorPilot's `127.0.0.1:6560`, redroid, Android 12 x86_64, Intel ADL-N graphics (Mesa), WebView 125 in
`org.chromium.webview_shell`. No Chrome, no temperature sensors (the cooling gates pass straight through). Its display runs
at **30 Hz**, so every frame is at least 33.3 ms: medians and p95 are stuck there and cannot show a small cost. What can be
compared is late frames (> 50 ms) and the script time per frame. Raw output:
`D:/Projects/tomato-builds/bench-out/ep/virtual/`.

### Screens (03:16-03:17, real touches through the phone's input)

| Page size (CSS px) | Home | Jobs, More work, Lorry freight | Vehicles | Wallet |
|---|---|---|---|---|
| 360x800 | fits | fit | fits | fits |
| 375x812 | fits | fit | fits | fits |
| 360x495 (the shell's own page, far shorter than a phone's) | labels cut, 11 px too wide | fit (Jobs scrolls 25 px) | fits | fits |

Every tap arrived on its button at all three sizes and opened the right screen; no page errors. Two faults, not fixed here:

1. Jobs: the highlighted row's description is grey on yellow and hard to read (`.ph-sub` keeps `--muted` there; other
   highlighted rows already inherit the dark colour).
2. Home below about 520 px of height in portrait (a split screen, say): the `max-height: 520px` layout meant for landscape
   puts the app buttons in columns too narrow for their labels.

The back and close buttons are 34x34 px, under the 38 px this check asks for; the taps on the screens' own buttons did not
test them. The pictures in `ui-*/` have no city behind the panel: page screenshots leave the canvases out on this WebView. A
capture of the display itself (`screen-during-base1.png`) shows the city, traffic and minimap drawn.

### Speed (03:18-04:10, 360x800, Low, `RES=1`, dry day, two rounds with the order turned round)

Frames over 50 ms per 1,000, round 1 / round 2:

| Route | Baseline `d8436b16` | Tip `685b08f7` | Tip, `?econ=0` |
|---|---|---|---|
| A standing still | 0 / 0 | 0 / 0 | 0 / 0 |
| B Jalan China lane | not run | 33.4 / 32.0 | 39.7 / 33.5 |
| C block loop | 16.1 / 26.9 | 8.9 / 12.8 | 15.8 / 9.5 |
| E central loop | 23.6 / 21.7 | 21.7 / 22.2 | 23.6 / 28.6 |

Script time per frame, ms (the bench's frame time less its `other`), round 1 / round 2:

| Route | Baseline | Tip | Tip, `?econ=0` | `play` alone: tip | `play` alone: `?econ=0` |
|---|---|---|---|---|---|
| A | 7.94 / 7.88 | 8.36 / 7.86 | 7.86 / 8.11 | 0.38 / 0.37 | 0.07 / 0.06 |
| B | not run | 10.72 / 9.98 | 10.07 / 9.98 | 0.30 / 0.29 | 0.19 / 0.14 |
| C | 8.64 / 9.32 | 8.66 / 8.91 | 8.76 / 8.54 | 0.22 / 0.21 | 0.10 / 0.09 |
| E | 7.21 / 7.18 | 7.55 / 7.44 | 7.21 / 7.40 | 0.24 / 0.22 | 0.08 / 0.08 |

- **No added stutter found**, tip against baseline or economy on against off: the late frames differ by less than two
  rounds of the same build do, or favour the tip.
- The economy's own work is small but repeatable: `play` is 0.1-0.3 ms a frame higher with it on, on every route in both
  rounds. The whole frame's script time does not separate cleanly (0.0-0.7 ms between single rounds, both signs). A real phone's
  processor is a different one, so this cost has to be measured there.
- The desktop readings (E4b route B +1.6 ms, E5b route A +1.3 ms, E12 route A +1.2 ms p95) can be neither confirmed nor
  ruled out as frame time behind a 30 Hz display. In script time A and B are 0.1 and 0.3 ms higher on average with the
  economy on, no more than two rounds of one build differ. `?econ=0` turns everything off at once: E12's flags were not
  tested alone.

### Loaded lorry (scenario L: the first 700 m across the centre, job in hand, GPS on)

| | Over 50 ms per 1,000 | Worst frame, ms | Script time per frame, ms |
|---|---|---|---|
| Own hatch, a delivery | 26.4 / 28.4 | 212 / 132 | 8.42 / 8.44 |
| Own lorry, 6 pallets | 35.0 / 27.5 | 154 / 197 | 8.70 / 8.38 |

All four drives ran to the end of the leg without a knock; the lorry had its 6 pallets and full condition. The first lorry
drive had more late frames than either hatch drive, the second did not: no clear cost, but only two rounds.

Limits: two rounds; the host is shared with five other virtual phones (load average on it 0.3-1.6); one screen capture
was taken during `base-1` route E; the bench reports console errors (none) but not uncaught ones, which only the screen
check listens for (none). No sound, heat, battery or memory-pressure check.

Left as found: no size override, no port links, nothing installed, my test save removed. Two small settings the game itself
stored for `localhost:4180` (minimap range, adaptation off) stay in that WebView.

## Why not the real phone (2026-12-24, on boss)

- 00:36: the phone (HUAWEI Y9 Prime 2019, `K7ENW19708002130`, over Wi-Fi at `192.168.68.114:5555`) was awake, unlocked and
  showing Chrome, battery 73 % and not charging.
- 00:36:31: another app, `my.aetherloom.bastion.debug`, was installed on it and came to the front, using about 70 % of a
  core. No bench was started: it would have taken the phone from whoever was testing, and the readings would have been wrong.
- By 00:39 adb listed the phone as offline, and by 00:44 it no longer answered on the network.

## The tools

- `tools/dev/phone-ep.sh`: the three series below, under the bench lock (released on any exit). It stops if the phone is
  missing, asleep, locked or showing another app, brings the bench's tab to the front, and restarts the phone's 10-minute
  screen timer before each run (only when it is awake already).
- `tools/dev/drive-bench.ts`, new scenario **L** (`--haul=lorry|hatch --pallets=6 --leg-m=700`): the first 700 m of a haul
  across the centre, with the job in hand and its GPS on; the lorry with 6 pallets, or the hatch with a delivery.
- `tools/dev/phone-ui-check.ts`: Home, Jobs, More work, Lorry freight, Vehicles and Wallet, opened by real touches through
  the phone's own input; checks that the tap arrives, the panel is inside the display, nothing is cut or covered.

All three ran on the virtual phone. For a phone without Chrome, `APP=org.chromium.webview_shell` uses that shell's one open page
(`--cdp-page`); `SIZE=720x1890` sets a display size for the run and `WAIT=3600` queues for a held lock. The size, the port links
and the lock are put back on any exit. The path through a real phone's Chrome (a new tab, the cooling gates) is still
untested with these scripts.

## Owed: the real phone (unlocked, Chrome in front, nothing else using it)

```
SERIAL=192.168.68.114:5555 bash tools/dev/phone-ep.sh D:/Projects/tomato-builds/bench-out/ep pairs 2
SERIAL=192.168.68.114:5555 bash tools/dev/phone-ep.sh D:/Projects/tomato-builds/bench-out/ep haul 2
SERIAL=192.168.68.114:5555 bash tools/dev/phone-ep.sh D:/Projects/tomato-builds/bench-out/ep ui
```

`pairs` runs the baseline (A, C, E), the tip (A, B, C, E) and the tip with `?econ=0` (A, B, C, E) in each round, the order
turned round every other round. The tip's runs serve both comparisons.

Desktop readings to look for (HANDOFF.md, none proven to be real cost): E4b route B +1.6 ms, E5b route A +1.3 ms, E12 flags
on/off route A +1.2 ms p95. `?econ=0` turns every economy system off at once, so a difference in A or B would not say which one.

The screen mirror (scrcpy) was running on the phone at 00:36. It adds work on the phone: note whether it is on, and compare
the baseline's rows with `docs/boss/baseline.md` before trusting absolute frame times.
