#!/usr/bin/env bash
# P0: the drive bench on the real phone over adb (PLAN_SOUTH.md). Alternates full and half render resolution, one cold
# page per run (A, C, E), cooling the phone down before each. Raw output: <out>/phone-<res>-<n>.{json,txt}.
# Usage: bash tools/dev/phone-bench.sh <dist> <outDir> [runs=3] [serial=K7ENW19708002130] [port=4196]
# P1: SCEN=A,C,E,F picks the scenarios, RES="1" the resolutions, TAG=phone the file prefix, QUERY=worker=0 page parameters,
# COOL=36 the battery gate in °C (P0: 32), COOL_CPU=42 the big-core gate, and BASE=<dist> runs a second build before each run of <dist> (alternating pairs; its files are tagged "<TAG>-base").
# EXTRA="--gl-calls" passes more drive-bench options. P3: BASE_EXTRA replaces EXTRA for the BASE build (e.g.
# EXTRA="--adapt --settle=60" BASE_EXTRA="" measures the new build with adaptation on against a build without it).
# Needs Chrome open on the phone (USB debugging on); the script sets up `adb reverse` and `adb forward` itself.
set -u
DIST=$1; OUT=$2; RUNS=${3:-3}; SERIAL=${4:-K7ENW19708002130}; PORT=${5:-4196}
SCEN=${SCEN:-A,C,E}; RES=${RES:-1 0.5}; TAG=${TAG:-phone}; QUERY=${QUERY:-}; BASE=${BASE:-}; BASE_SCEN=${BASE_SCEN:-$SCEN}
mkdir -p "$OUT"
adb -s "$SERIAL" reverse tcp:$PORT tcp:$PORT >/dev/null
adb -s "$SERIAL" forward tcp:9222 localabstract:chrome_devtools_remote >/dev/null
one() { # dist tag scenarios res extra
  echo "== $2 $(date +%T)"
  node tools/dev/drive-bench.ts --dist="$1" --port=$PORT --cdp=http://localhost:9222 --adb="$SERIAL" --cool=${COOL:-32} --cool-cpu=${COOL_CPU:-42} \
    --quality=low --scenarios="$3" --runs=1 --res=$4 ${QUERY:+--query=$QUERY} ${5:-} --out="$OUT/$2.json" > "$OUT/$2.txt" 2>&1
  grep -E '^=== |"p95Ms"|thermal|^  adapt' "$OUT/$2.txt" | sed -E 's/.*"medianMs":([0-9.]+),"p95Ms":([0-9.]+),"p99Ms":([0-9.]+),"worstMs":([0-9.]+),"over50":([0-9]+),"over100":([0-9]+).*/  median \1 p95 \2 p99 \3 worst \4 >50 \5 >100 \6/' | cut -c1-200
}
for n in $(seq 1 "$RUNS"); do
  for res in $RES; do
    [ -n "$BASE" ] && one "$BASE" "$TAG-base-res${res}-$n" "$BASE_SCEN" "$res" "${BASE_EXTRA-${EXTRA:-}}"
    one "$DIST" "$TAG-res${res}-$n" "$SCEN" "$res" "${EXTRA:-}"
  done
done
echo "== done $(date +%T)"
