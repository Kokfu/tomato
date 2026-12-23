# EP notes: the phone check of the whole economy line

Branch `lane-ep/phone` (worktree `.claude/worktrees/ep`), cut from `night/city-realism-2` at `685b08f7`. Builds: baseline
`D:/Projects/tomato-builds/baseline` (`d8436b16`) and `D:/Projects/tomato-builds/ep-tip` (`685b08f7`, built 2026-12-24).

## Status: NOT RUN YET. There is no phone result in this file.

2026-12-24, on boss:

- 00:36: the phone (HUAWEI Y9 Prime 2019, `K7ENW19708002130`, over Wi-Fi at `192.168.68.114:5555`) was awake, unlocked and
  showing Chrome, battery 73 % and not charging.
- 00:36:31: another app, `my.aetherloom.bastion.debug`, was installed on it and came to the front, using about 70 % of a
  core. No bench was started: it would have taken the phone from whoever was testing, and the readings would have been wrong.
- By 00:39 adb listed the phone as offline, and by 00:44 it no longer answered on the network.
- 00:44: the `street-fix-4` lane took the bench lock.

So nothing here says whether the economy is smooth on the phone. The desktop benches of each milestone still stand.

## What is ready

- `tools/dev/phone-ep.sh`: the three series below, under the bench lock (released on any exit). It stops if the phone is
  missing, asleep, locked or showing another app, brings the bench's tab to the front, and restarts the phone's 10-minute
  screen timer before each run (only when it is awake already).
- `tools/dev/drive-bench.ts`, new scenario **L** (`--haul=lorry|hatch --pallets=6 --leg-m=700`): the first 700 m of a haul
  across the centre, with the job in hand and its GPS on; the lorry with 6 pallets, or the hatch with a delivery.
- `tools/dev/phone-ui-check.ts`: Home, Jobs, More work, Lorry freight, Vehicles and Wallet, opened by real touches through
  the phone's own input; checks that the tap arrives, the panel is inside the display, nothing is cut or covered.

Tested so far: scenario L in the lorry, on boss's desktop, over the whole 1.9 km leg (before `--leg-m` was added): 6 pallets
loaded, driven and delivered. Its frame times are not used (Remote Desktop). **Not tested yet:** `--leg-m`, the hatch
leg, `phone-ui-check.ts`, and `phone-ep.sh` beyond its refusal to start while the lock is held.

## To run (phone unlocked, Chrome in front, nothing else using it)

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
