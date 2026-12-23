#!/usr/bin/env bash
# EP: the phone check's series, all under the bench lock (taken here, released on any exit). It stops, and says why, if the
# phone is missing, asleep, locked, or showing another app than Chrome: it never wakes or unlocks it.
# Usage: SERIAL=<adb serial> bash tools/dev/phone-ep.sh <out> pairs|haul|ui [rounds=2]
#   pairs  BASE (A,C,E), TIP (A,B,C,E), TIP ?econ=0 (A,B,C,E): the order turns round every other round, one cold page each
#   haul   the same leg in the hatch with a delivery and in the lorry with 6 pallets (scenario L)
#   ui     the Jobs, Vehicles and Wallet screens by real touches
# BASE, TIP: the builds. COOL=32 COOL_CPU=42: the cooling gates of docs/boss/baseline.md.
set -u
OUT=$1; WHAT=$2; ROUNDS=${3:-2}; PORT=${PORT:-4180}
BASE=${BASE:-D:/Projects/tomato-builds/baseline}; TIP=${TIP:-D:/Projects/tomato-builds/ep-tip}
LOCK=${LOCK:-D:/Projects/tomato-builds/bench.lock}; : "${SERIAL:?set SERIAL to the adb serial}"
mkdir -p "$OUT"
mkdir "$LOCK" || { echo "bench lock held: $(cat "$LOCK/owner.txt" 2>/dev/null)"; exit 1; }
trap 'kill $FRONT 2>/dev/null; rm -f "$LOCK/owner.txt"; rmdir "$LOCK"' EXIT
FRONT=; echo "EP lane, phone $WHAT, $(date)" > "$LOCK/owner.txt"
ready() {
  local s; s=$(adb -s "$SERIAL" shell "dumpsys power | grep mWakefulness=; dumpsys window | grep -E 'mCurrentFocus|isStatusBarKeyguard'" 2>&1)
  case "$s" in *mWakefulness=Awake*) ;; *) echo "STOP: the phone is asleep or missing: $s"; exit 2;; esac
  case "$s" in *isStatusBarKeyguard=true*) echo "STOP: the phone is locked"; exit 2;; esac
  case "$s" in *com.android.chrome/*) ;; *) echo "STOP: another app is in front: $s"; exit 2;; esac
}
ready
adb -s "$SERIAL" reverse tcp:$PORT tcp:$PORT >/dev/null && adb -s "$SERIAL" forward tcp:9222 localabstract:chrome_devtools_remote >/dev/null || exit 2
# The bench's own tab does not always come to the front by itself (docs/boss/baseline.md): bring it there once it opens.
node -e '
const seen = new Set(), port = process.argv[1];
setInterval(async () => { try {
  for (const t of await (await fetch("http://localhost:9222/json/list")).json()) if (t.url.startsWith(`http://localhost:${port}/`) && !seen.has(t.id)) { seen.add(t.id); await fetch(`http://localhost:9222/json/activate/${t.id}`); }
} catch { /* the phone is between pages */ } }, 500);' "$PORT" & FRONT=$!
one() { # label dist scenarios query extra
  ready
  adb -s "$SERIAL" shell input keyevent 224 # (awake already, checked above: restarts the 10-minute screen timer, no more)
  echo "== $1 $(date +%T)"
  node tools/dev/drive-bench.ts --dist="$2" --port=$PORT --cdp=http://localhost:9222 --adb="$SERIAL" --cool=${COOL:-32} --cool-cpu=${COOL_CPU:-42} \
    --quality=low --scenarios="$3" --runs=1 --res=1 --query="time=day&rain=off${4:+&$4}" ${5:-} --out="$OUT/$1.json" > "$OUT/$1.txt" 2>&1 || { echo "STOP: $1 failed: $(grep -m1 -A2 'bench failed' "$OUT/$1.txt")"; exit 3; }
  node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));for(const x of j.results)console.log("  "+x.name,"median",x.medianMs,"p95",x.p95Ms,"p99",x.p99Ms,"worst",x.worstMs,">50",x.over50,"of",x.frames,"battery",x.thermal?.before?.battery)' "$OUT/$1.json"
}
[ "$WHAT" = ui ] && { node tools/dev/phone-ui-check.ts --dist="$TIP" --out="$OUT/ui" --port=$PORT --cdp=http://localhost:9222 --adb="$SERIAL"; exit $?; }
for n in $(seq 1 "$ROUNDS"); do
  if [ "$WHAT" = pairs ]; then L=(base tip off); else L=(hatch lorry); fi
  [ $((n % 2)) -eq 0 ] && { R=(); for x in "${L[@]}"; do R=("$x" "${R[@]}"); done; L=("${R[@]}"); }
  for b in "${L[@]}"; do case $b in
    base) one base-$n "$BASE" A,C,E "";; tip) one tip-$n "$TIP" A,B,C,E "";; off) one off-$n "$TIP" A,B,C,E "econ=0";;
    *) one haul-$b-$n "$TIP" L "" "--haul=$b";;
  esac; done
done
echo "== done $(date +%T)"
