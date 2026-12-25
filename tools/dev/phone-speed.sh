#!/usr/bin/env bash
# Is a newer build slower on the phone? The same routes on several builds, the order turned round every other round. Each
# run is one cold page through phone-ep.sh, which holds the bench lock for that run only and puts the phone back after it.
# Usage: SERIAL=<adb serial> [APP=org.chromium.webview_shell SIZE=720x1890] bash tools/dev/phone-speed.sh <out> <from round> <to round> <scenarios> <label=build[?query]>...
#   OPTS="--gpu" RES=2: passed on to the bench. A run that is already in <out> is not repeated, so a stopped series can go on.
set -u
OUT=$1; FROM=$2; TO=$3; SCEN=$4; shift 4
for n in $(seq "$FROM" "$TO"); do
  L=("$@"); [ $((n % 2)) -eq 0 ] && { R=(); for x in "${L[@]}"; do R=("$x" "${R[@]}"); done; L=("${R[@]}"); }
  for x in "${L[@]}"; do
    label=${x%%=*}; rest=${x#*=}; dist=${rest%%\?*}; query=; [ "$dist" != "$rest" ] && query=${rest#*\?}
    [ -s "$OUT/$label-$n.json" ] && continue
    WAIT=${WAIT:-3600} bash "$(dirname "$0")/phone-ep.sh" "$OUT" run "$label-$n" "$dist" "$SCEN" "$query" "${OPTS:-}" || exit $?
  done
done
echo "== series done $(date +%T)"
