import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RouteGraph } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';
import { Traffic, KIND, SIZE } from '../../src/life/traffic.ts';
import type { Vehicle } from '../../src/life/traffic.ts';
import { PD_BAY, PD_BAYS, PD_ROAD, pdStation, setPadunganOff } from '../../src/world/district/padunganStreet.ts';
import { setStreetFix } from '../../src/world/district/streetfix.ts';

const graph = new RouteGraph(JSON.parse(readFileSync(new URL('../../public/data/kuching/drive-graph.json', import.meta.url), 'utf8')) as GraphFile);
const traffic = new Traffic(graph, { ground: () => 0, loaded: () => true, width: () => PD_ROAD, signal: () => false });
const name = (e: number) => graph.names[graph.ename[e]];
const padungan = Array.from({ length: graph.edgeCount }, (_, i) => i).filter(i => name(i) === 'Jalan Padungan');
const pt = (e: number, s: number, off: number, fwd = true) => {
  const out = { x: 0, z: 0, tx: 0, tz: 0 };
  traffic.pathPoint({ s, cur: { e, fwd, off, len: graph.elen[e] } } as Vehicle, 0, out);
  return out;
};
const left = (base: ReturnType<typeof pt>, p: ReturnType<typeof pt>) => (p.x - base.x) * base.tz - (p.z - base.z) * base.tx;

test('Padungan: cars and kapcai use the median lane on both mapped carriageways, not marked bays', () => {
  setStreetFix(true);
  try {
    let east = 0, west = 0, oldInBays = 0;
    for (const e of padungan) for (let s = 4; s < graph.elen[e] - 4; s += 6) {
      // Recover the actual centreline with the place disabled so the test doesn't use the correction twice.
      setPadunganOff(true);
      const c = pt(e, s, 0);
      const station = pdStation(c.x, c.z);
      setPadunganOff(false);
      if (station.s < PD_BAYS[0] + 5 || station.s > PD_BAYS[1] - 5 || Math.abs(station.d) > 7) continue;
      assert.equal(graph.isOneWay(e), true);
      assert.equal(traffic.good[e * 2 + 1], 0);
      if (station.d < 0) {
        east++;
        assert.ok(c.tx > 0, 'north side travels east');
      } else {
        west++;
        assert.ok(c.tx < 0, 'south side travels west');
      }
      for (const kind of [KIND.saloon, KIND.kapcai, KIND.pickup]) {
        const old = traffic.laneOffset(e, kind);
        if (old > PD_ROAD / 2 - PD_BAY) oldInBays++;
        const next = left(c, pt(e, s, old));
        assert.ok(Math.abs(next + PD_BAY / 2) < 1e-4, JSON.stringify({e,s,station,c,old,next,kind}));
        assert.ok(next + SIZE[kind].hw < PD_ROAD / 2 - PD_BAY, 'body is clear of painted parking band');
        assert.ok(next - SIZE[kind].hw > -PD_ROAD / 2, 'body is clear of median kerb');
      }
    }
    assert.ok(east >= 40 && west >= 40 && oldInBays >= 240, JSON.stringify({ east, west, oldInBays }));
  } finally { setPadunganOff(null); setStreetFix(null); }
});

test('Padungan: blend at band ends is gradual, street-fix opt-out and other corridors are unchanged', () => {
  setStreetFix(true);
  try {
    let changed = 0, unchanged = 0, largestBlendStep = 0;
    for (const e of padungan) {
      let previous: number | undefined;
      const off = traffic.laneOffset(e, KIND.saloon);
      for (let s = 0; s < graph.elen[e]; s += 0.45) {
        setPadunganOff(true);
        const base = pt(e, s, 0), old = pt(e, s, off);
        setPadunganOff(false);
        const bias = left(base, pt(e, s, off)) - left(base, old);
        if (Math.abs(bias) < 1e-8) unchanged++;
        else changed++;
        if (previous !== undefined) largestBlendStep = Math.max(largestBlendStep, Math.abs(bias - previous));
        previous = bias;
      }
    }
    assert.ok(changed > 1000 && unchanged > 1000, JSON.stringify({ changed, unchanged }));
    assert.ok(largestBlendStep <= 0.36, 'bias changes by up to ' + largestBlendStep + 'm per 0.45m of travel');

    const controls = Array.from({ length: graph.edgeCount }, (_, i) => i).filter(e => ['Jalan Tunku Abdul Rahman', 'Jalan Chan Chin Ann'].includes(name(e)));
    assert.ok(controls.length > 1);
    for (const e of controls) {
      const pos = graph.elen[e] / 2, width = traffic.laneOffset(e, KIND.saloon);
      const active = pt(e, pos, width);
      setStreetFix(false);
      assert.deepEqual(pt(e, pos, width), active);
      setStreetFix(true);
    }
  } finally { setPadunganOff(null); setStreetFix(null); }
});
