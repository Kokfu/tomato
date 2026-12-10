// PLAN_ECONOMY.md E11a: helpers shared by the airport specs (desktop and touch).
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { ECON, tenSen } from './econ-e3a-helpers.ts';
import { kerbXZ, ORIGINS } from '../../src/play/airport.ts';

export { ECON, tenSen, ORIGINS };

/** The lay-by at the Arrival Hall kerb, under the departure deck, facing west along the hall (left-hand traffic). */
export const LAYBY = (() => {
  const [x, z] = kerbXZ(60, -2.5), [x2, z2] = kerbXZ(61, -2.5);
  return [x, z, Math.atan2(x2 - x, z2 - z)] as [number, number, number];
})();

/** Airlines that fly to Kuching, and a few more: none may appear on the phone or in a toast. */
export const AIRLINES = /air\s?asia|malaysia airlines|maswings|batik|firefly|scoot|singapore airlines|royal brunei|malindo|jetstar|airline|airways/i;

/** The fixed fare of a zone (economy.json). */
export const zoneFare = (z: string): number => ECON.fares.airport[`zone${z}`];
/** The zone of a road distance from the kerb (the test's own copy of the rule). */
export const zoneOf = (m: number): string | null => { const a = ECON.airport, km = m / 1000; return km <= 0 ? null : km <= a.zoneAKm ? 'A' : km <= a.zoneBKm ? 'B' : km <= a.zoneCKm ? 'C' : null; };

/** Stop the player's car in the lay-by at the Arrival Hall kerb, and wait for the airport desk to see it there. */
export async function toKerb(page: Page): Promise<void> {
  await carTo(page, ...LAYBY);
  await page.waitForFunction(() => (window as any).__k3d.play.airportDesk.atKerb, null, { timeout: 20_000 });
}

/** The airport now: the queue, the flights to come, the head-of-queue time. */
export const airport = (page: Page) => k3d(page, (k) => {
  const d = k.play.airportDesk;
  return { queue: d.queue ? { ...d.queue } : null, flights: d.arrivals.flights.map((f: any) => ({ ...f })), landed: d.arrivals.landed.length, headUntil: d.headUntil, time: k.play.time, atKerb: d.atKerb };
});

/** Land the next flight now, with this many passengers for taxis (as its real seconds running out would). */
export async function landNext(page: Page, pax: number): Promise<{ id: number; from: string }> {
  return page.evaluate((pax) => {
    const k = (window as any).__k3d, f = k.play.airportDesk.arrivals.flights[0];
    f.pax = pax; f.lands = k.play.time;
    return { id: f.id, from: f.from };
  }, pax);
}
