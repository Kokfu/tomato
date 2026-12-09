// E4a calibration (not part of the suite: runs only with K3D_EXPRESS_PACE=1): how fast the kapcai on its back-lane route
// and a car on the car route really cover old-town express trips, driven by the route driver.
import { test } from '@playwright/test';
import { START_PAINT } from '../../src/vehicle/VehiclePhysics.ts';
import { openWith, startAtCar } from './econ-helpers.ts';
import { getIn } from './econ-e2a-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { driveRoute } from './driving-helpers.ts';

const PAIRS: [number, number, number, number][] = [[1249, 260, 898, 138], [1210, 253, 1011, 66], [1156, 143, 950, 37], [1149, 245, 1268, 159]];
const save = (kind: string) => JSON.stringify({
  v: 2, money: 50, earned: 50, spent: 0, ledger: { in: {}, out: {} }, jobs: { delivery: 6 }, rating: 4.5,
  owned: [{ id: kind, kind, paint: START_PAINT, damage: 0, fuel: 1, upgrades: { engine: 0, brakes: 0, tyres: 0 }, at: null }],
  using: kind, hire: null, home: null, day: 0, photos: [], trials: {}, fines: [], outfit: {}, walker: null,
});

for (const kind of ['kapcai', 'hatch']) {
  test(`pace ${kind}`, async ({ page }) => {
    test.skip(!process.env.K3D_EXPRESS_PACE, 'calibration only');
    test.setTimeout(900_000);
    await openWith(page, { 'k3d.save2': save(kind) }, './?hotspots=0');
    await startAtCar(page);
    await getIn(page);
    await page.waitForFunction(() => !!(window as any).__k3d.play.graph || ((window as any).__k3d.play.load(), false), null, { timeout: 60_000 });
    const out: unknown[] = [];
    for (const [ax, az, bx, bz] of PAIRS) for (const profile of kind === 'kapcai' ? ['kapcai', 'car'] : ['car']) for (const [speed, cornerSpeed] of [[10, 4.5], [16, 6]]) {
      const r = await page.evaluate(({ ax, az, bx, bz, profile }) => {
        const g = (window as any).__k3d.play.graph;
        const r = g.route(ax, az, bx, bz, { maxSnapStart: 250, maxSnap: 160, endEdge: (e: number) => g.typeOf(e) !== 'service' && !(g.eflags[e] & 2), profile });
        const pts: [number, number][] = [];
        for (let i = 0; i < r.points.length; i += 2) if (r.segEdge[i / 2] !== -1 || i === r.points.length - 2 || i === 0) pts.push([r.points[i], r.points[i + 1]]);
        return { pts, length: r.length, alley: r.segEdge.filter((e: number) => e >= 0 && g.eflags[e] & 16).length };
      }, { ax, az, bx, bz, profile });
      const [p0, p1] = [r.pts[1], r.pts[2]];
      await carTo(page, p0[0], p0[1], Math.atan2(p1[0] - p0[0], p1[1] - p0[1]));
      const res = await driveRoute(page, r.pts.slice(2), { speed, cornerSpeed, speedup: 3, tolerance: 6, maxSeconds: 400 });
      const game = (res.frames * 3) / 60;
      out.push({ kind, profile, pair: [ax, az, bx, bz], speed, cornerSpeed, length: Math.round(r.length), alleyEdges: r.alley, reached: res.reached, game: +game.toFixed(1), avg: +(res.distance / game).toFixed(2), impacts: res.impacts, offRoad: res.offRoadFrames, par: +(15 + r.length / 9).toFixed(1) });
      console.log(JSON.stringify(out[out.length - 1]));
    }
  });
}
