#!/usr/bin/env bash
# EP: the phone check's series, all under the bench lock (taken here, released on any exit). It stops, and says why, if the
# phone is missing, asleep, locked, or showing another app than Chrome: it never wakes or unlocks it.
# Usage: SERIAL=<adb serial> bash tools/dev/phone-ep.sh <out> pairs|haul|ui [rounds=2]
#   pairs  BASE (A,C,E), TIP (A,B,C,E), TIP ?econ=0 (A,B,C,E): the order turns round every other round, one cold page each
#   haul   the same leg in the hatch with a delivery and in the lorry with 6 pallets (scenario L)
#   run <label> <build> <scenarios> [query] [bench options]   one cold page, the lock held for this run only (phone-speed.sh)
#   ui     the Jobs, Vehicles and Wallet screens by real touches
# APP=org.chromium.webview_shell: a phone without Chrome (a virtual one): its WebView test shell, started here on a blank page
#   when it is not in front, and its one page used for every run.
# SIZE=720x1890: this display size for the run (wm size), put back on any exit. Refused when an override is already set.
# BASE, TIP: the builds. COOL=32 COOL_CPU=42: the cooling gates of docs/boss/baseline.md.
set -u
OUT=$1; WHAT=$2; ROUNDS=${3:-2}; RES=${RES:-1}; PORT=${PORT:-4180}; APP=${APP:-com.android.chrome}; PAGE=
BASE=${BASE:-D:/Projects/tomato-builds/baseline}; TIP=${TIP:-D:/Projects/tomato-builds/ep-tip}
LOCK=${LOCK:-D:/Projects/tomato-builds/bench.lock}; : "${SERIAL:?set SERIAL to the adb serial}"
mkdir -p "$OUT"
for _ in $(seq 1 ${WAIT:-0}); do [ -d "$LOCK" ] || break; sleep 1; done # WAIT=3600: queue this many seconds for a held lock
mkdir "$LOCK" || { echo "bench lock held: $(cat "$LOCK/owner.txt" 2>/dev/null)"; exit 1; }
REV=; FWD=; SIZED=
undo() { # only what this run added
  kill $FRONT 2>/dev/null
  [ -n "$REV" ] && adb -s "$SERIAL" reverse --remove tcp:$PORT; [ -n "$FWD" ] && adb -s "$SERIAL" forward --remove tcp:9222
  [ -n "$SIZED" ] && adb -s "$SERIAL" shell wm size reset
  rm -f "$LOCK/owner.txt"; rmdir "$LOCK"
}
trap undo EXIT; trap 'exit 130' INT TERM
FRONT=; echo "EP lane, phone $WHAT, $(date)" > "$LOCK/owner.txt"
ready() {
  local s; s=$(adb -s "$SERIAL" shell "dumpsys power | grep mWakefulness=; dumpsys window | grep -E 'mCurrentFocus|isStatusBarKeyguard'" 2>&1)
  case "$s" in *mWakefulness=Awake*) ;; *) echo "STOP: the phone is asleep or missing: $s"; exit 2;; esac
  case "$s" in *isStatusBarKeyguard=true*) echo "STOP: the phone is locked"; exit 2;; esac
  case "$s" in *"$APP"/*) ;; *) echo "STOP: another app is in front: $s"; exit 2;; esac
}
if [ -n "${SIZE:-}" ]; then
  adb -s "$SERIAL" shell wm size | grep -q Override && { echo "STOP: a size override is already set"; exit 2; }
  SIZED=1; adb -s "$SERIAL" shell wm size "$SIZE" || exit 2; sleep 3
fi
SOCKET=chrome_devtools_remote
if [ "$APP" = org.chromium.webview_shell ]; then
  PAGE=--cdp-page
  adb -s "$SERIAL" shell "dumpsys window | grep mCurrentFocus" | grep -q "$APP/" || { adb -s "$SERIAL" shell am start -W -n $APP/.WebViewBrowserActivity -d about:blank >/dev/null; sleep 3; }
  SOCKET=webview_devtools_remote_$(adb -s "$SERIAL" shell pidof $APP | tr -d '\r')
fi
ready
adb -s "$SERIAL" reverse tcp:$PORT tcp:$PORT >/dev/null || exit 2; REV=1
adb -s "$SERIAL" forward tcp:9222 localabstract:$SOCKET >/dev/null || exit 2; FWD=1
# The bench's own tab does not always come to the front by itself (docs/boss/baseline.md): bring it there once it opens.
if [ -z "$PAGE" ]; then node -e '
const seen = new Set(), port = process.argv[1];
setInterval(async () => { try {
  for (const t of await (await fetch("http://localhost:9222/json/list")).json()) if (t.url.startsWith(`http://localhost:${port}/`) && !seen.has(t.id)) { seen.add(t.id); await fetch(`http://localhost:9222/json/activate/${t.id}`); }
} catch { /* the phone is between pages */ } }, 500);' "$PORT" & FRONT=$!; fi
one() { # label dist scenarios query extra
  ready
  adb -s "$SERIAL" shell input keyevent 224 # (awake already, checked above: restarts the 10-minute screen timer, no more)
  echo "== $1 $(date +%T)"
  node tools/dev/drive-bench.ts --dist="$2" --port=$PORT --cdp=http://localhost:9222 --adb="$SERIAL" --cool=${COOL:-32} --cool-cpu=${COOL_CPU:-42} \
    --quality=low --scenarios="$3" --runs=1 --res=$RES --query="time=day&rain=off${4:+&$4}" $PAGE ${5:-} --out="$OUT/$1.json" > "$OUT/$1.txt" 2>&1 || { echo "STOP: $1 failed: $(grep -m1 -A2 'bench failed' "$OUT/$1.txt")"; exit 3; }
  node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));for(const x of j.results)console.log("  "+x.name,"median",x.medianMs,"p95",x.p95Ms,"p99",x.p99Ms,"worst",x.worstMs,">50",x.over50,"of",x.frames,"battery",x.thermal?.before?.battery)' "$OUT/$1.json"
}
[ "$WHAT" = ui ] && { node tools/dev/phone-ui-check.ts --dist="$TIP" --out="$OUT/ui" --port=$PORT --cdp=http://localhost:9222 --adb="$SERIAL" $PAGE; exit $?; }
[ "$WHAT" = run ] && { one "$3" "$4" "$5" "${6:-}" "${7:-}"; exit $?; }
for n in $(seq 1 "$ROUNDS"); do
  if [ "$WHAT" = pairs ]; then L=(base tip off); else L=(hatch lorry); fi
  [ $((n % 2)) -eq 0 ] && { R=(); for x in "${L[@]}"; do R=("$x" "${R[@]}"); done; L=("${R[@]}"); }
  for b in "${L[@]}"; do case $b in
    base) one base-$n "$BASE" A,C,E "";; tip) one tip-$n "$TIP" A,B,C,E "";; off) one off-$n "$TIP" A,B,C,E "econ=0";;
    *) one haul-$b-$n "$TIP" L "" "--haul=$b";;
  esac; done
done
echo "== done $(date +%T)"
