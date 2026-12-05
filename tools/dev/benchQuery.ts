// Page address parameters for the benches (drive-bench.ts, layer-probe.ts): a dry day at 09:40 unless the query names
// `time=` / `rain=` itself. The game freezes that day only for `navigator.webdriver` (src/world/dayCycle.ts
// startModes); the phone's Chrome driven over --cdp is not one, so there the clock used to run (09:40 + 45 s per game
// hour) and the routes late in a page ran at dusk and night (docs/perf-phone/NIGHT-BENCH.md).
export function pinDryDay(q: string): string {
  const p = new URLSearchParams(q);
  return [q, p.has('time') ? '' : 'time=day', p.has('rain') ? '' : 'rain=off'].filter(Boolean).join('&');
}
