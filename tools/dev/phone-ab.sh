#!/usr/bin/env bash
# Phone speed (docs/perf-phone/NOTES.md): balanced A/B(/C...) phone series: each round runs every build once, the order rotating each round
# (round 1: b1 b2 b3, round 2: b3 b2 b1 ... reversed every other round). One cold page per run.
# Usage: bash tools/dev/phone-ab.sh <out> <rounds> <scen> "<extra>" label=dist[=query] ...
# Query per build is appended to time=day&rain=off. A label `name@0.7` runs that build at render scale 0.7 (--res).
set -u
OUT=$1; ROUNDS=$2; SCEN=$3; EXTRA=$4; shift 4
mkdir -p "$OUT"
SERIAL=K7ENW19708002130; PORT=4196
adb -s $SERIAL reverse tcp:$PORT tcp:$PORT >/dev/null
adb -s $SERIAL forward tcp:9222 localabstract:chrome_devtools_remote >/dev/null
BUILDS=("$@")
for r in $(seq 1 "$ROUNDS"); do
  if [ $((r % 2)) -eq 1 ]; then ORDER=("${BUILDS[@]}"); else ORDER=(); for ((i=${#BUILDS[@]}-1; i>=0; i--)); do ORDER+=("${BUILDS[$i]}"); done; fi
  for b in "${ORDER[@]}"; do
    IFS='=' read -r label dist q <<< "$b"
    res=1; case "$label" in *@*) res=${label#*@};; esac   # label@0.7: render scale 0.7 (drive-bench --res)
    Q="time=day&rain=off${q:+&$q}"
    echo "== r$r $label $(date +%T)"
    node tools/dev/drive-bench.ts --dist="$dist" --port=$PORT --cdp=http://localhost:9222 --adb=$SERIAL --cool=${COOL:-36} --cool-cpu=${COOL_CPU:-42} \
      --quality=low --scenarios="$SCEN" --runs=1 --res=$res --query="$Q" $EXTRA --out="$OUT/$label-$r.json" > "$OUT/$label-$r.txt" 2>&1
    node -e "try{const j=require(process.argv[1]);for(const x of j.results)console.log('  '+x.name.split(' ')[0],'p95',x.p95Ms,'mean',(1000/x.avgFps).toFixed(2),'scale',x.adapt?.scale,'cpu',x.thermal?.before?.cluster1)}catch(e){console.log('  NO RESULT')}" "$OUT/$label-$r.json"
  done
done
echo "== done $(date +%T)"
