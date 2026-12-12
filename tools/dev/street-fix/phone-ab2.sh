#!/usr/bin/env bash
# Street fix round 4: phone A/B of one build, a flag's off arm against the default, with round 3's pitfalls handled:
# each arm waits for the phone to stand upright (a landscape arm reads about 5 ms worse on route E), the bench's tab is
# kept in front (tools/dev/street-fix/phone-front.mjs), and every arm's page size is written to <outDir>/orientation.log.
# Usage: OFFQ='<flag>=0' bash tools/dev/street-fix/phone-ab2.sh <dist> <outDir>
#   SCEN=A,C,E,F (routes; A,C,E,F,G,K for the airport), ORDER="on-1 off-1 off-2 on-2", COOL=36, PORT=4191, SERIAL=<adb serial>
# Low preset, full resolution (tools/dev/phone-bench.sh). Hold the bench lock; no other drive-bench may be running.
set -u
DIST=$1; OUT=$2
SERIAL=${SERIAL:-K7ENW19708002130}; PORT=${PORT:-4191}
export SCEN=${SCEN:-A,C,E,F} RES=1 COOL=${COOL:-36}
OFFQ=${OFFQ:-streetfix=0}; ORDER=${ORDER:-on-1 off-1 off-2 on-2}
mkdir -p "$OUT"
node tools/dev/street-fix/phone-front.mjs "$PORT" > "$OUT/front.log" 2>&1 &
FRONT=$!
trap 'kill $FRONT 2>/dev/null' EXIT
upright() { # wait (up to 5 min) until the display is in portrait
  local r=
  for _ in $(seq 1 60); do
    r=$(adb -s "$SERIAL" shell dumpsys input | grep -m1 SurfaceOrientation | tr -dc '0-9')
    [ "$r" = "0" ] && return 0
    sleep 5
  done
  echo "not upright (SurfaceOrientation $r)"; return 1
}
for tag in $ORDER; do
  adb -s "$SERIAL" shell input keyevent KEYCODE_WAKEUP
  upright || echo "$tag started without an upright display" >> "$OUT/orientation.log"
  case $tag in off-*) Q=$OFFQ ;; *) Q= ;; esac
  TAG=$tag QUERY=$Q bash tools/dev/phone-bench.sh "$DIST" "$OUT" 1 "$SERIAL" "$PORT"
  echo "$tag $(grep -ho '"css":\[[0-9, ]*\]' "$OUT/$tag-res1-1.json" | sort -u | tr '\n' ' ')" >> "$OUT/orientation.log"
done
echo "== all arms done $(date +%T)"
