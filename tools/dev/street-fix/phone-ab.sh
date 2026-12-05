#!/usr/bin/env bash
# Street fix: phone A/B of one build, `?streetfix=0` (off) against the default (on), balanced order on, off, off, on.
# Usage: bash tools/dev/street-fix/phone-ab.sh <dist> <outDir>
# OFFQ=<query> names another off arm (OFFQ=ehfix=0: place 3 alone).
# Routes A, C, E, F at full resolution, Low preset (tools/dev/phone-bench.sh). Check first that no other session is benching.
set -u
DIST=$1; OUT=$2
export SCEN=A,C,E,F RES=1 COOL=36
OFFQ=${OFFQ:-streetfix=0}
TAG=on-1 bash tools/dev/phone-bench.sh "$DIST" "$OUT" 1
TAG=off-1 QUERY=$OFFQ bash tools/dev/phone-bench.sh "$DIST" "$OUT" 1
TAG=off-2 QUERY=$OFFQ bash tools/dev/phone-bench.sh "$DIST" "$OUT" 1
TAG=on-2 bash tools/dev/phone-bench.sh "$DIST" "$OUT" 1
