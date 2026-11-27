#!/usr/bin/env bash
# P0: the drive bench on the real phone over adb (PLAN_SOUTH.md). Alternates full and half render resolution, one cold
# page per run (A, C, E), cooling the phone down before each. Raw output: <out>/phone-<res>-<n>.{json,txt}.
# Usage: bash tools/dev/phone-bench.sh <dist> <outDir> [runs=3] [serial=K7ENW19708002130] [port=4196]
# Needs Chrome open on the phone (USB debugging on); the script sets up `adb reverse` and `adb forward` itself.
set -u
DIST=$1; OUT=$2; RUNS=${3:-3}; SERIAL=${4:-K7ENW19708002130}; PORT=${5:-4196}
mkdir -p "$OUT"
adb -s "$SERIAL" reverse tcp:$PORT tcp:$PORT >/dev/null
adb -s "$SERIAL" forward tcp:9222 localabstract:chrome_devtools_remote >/dev/null
for n in $(seq 1 "$RUNS"); do
  for res in 1 0.5; do
    tag="phone-res${res}-$n"
    echo "== $tag $(date +%T)"
    node tools/dev/drive-bench.ts --dist="$DIST" --port=$PORT --cdp=http://localhost:9222 --adb="$SERIAL" --cool=32 --cool-cpu=42 \
      --quality=low --scenarios=A,C,E --runs=1 --res=$res --out="$OUT/$tag.json" > "$OUT/$tag.txt" 2>&1
    grep -E '^=== |"p95Ms"|thermal' "$OUT/$tag.txt" | sed -E 's/.*"medianMs":([0-9.]+),"p95Ms":([0-9.]+),"p99Ms":([0-9.]+),"worstMs":([0-9.]+),"over50":([0-9]+),"over100":([0-9]+).*/  median \1 p95 \2 p99 \3 worst \4 >50 \5 >100 \6/' | cut -c1-200
  done
done
echo "== done $(date +%T)"
