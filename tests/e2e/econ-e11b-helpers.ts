// PLAN_ECONOMY.md E11b: helpers shared by the Kuching Sentral specs (desktop and touch).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { k3d } from './econ-helpers.ts';
import { carTo } from './econ-e2b-helpers.ts';
import { ECON, tenSen } from './econ-e3a-helpers.ts';
import { BUS_ORIGINS, RANK, SHUTTLE_TO } from '../../src/play/sentral.ts';
import { fareFor } from '../../src/play/missions.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import type { GraphFile } from '../../src/ui/Router.ts';

export { ECON, tenSen, BUS_ORIGINS, RANK, SHUTTLE_TO, fareFor };

/**
 * Express bus companies and parcel services at Kuching Sentral and on Sarawak's long-distance routes, and the words of
 * their counters' names: none may appear on the phone or in a toast.
 */
export const BUS_COMPANIES = /bus\s?asia|biaramas|eva express|borneo highway|bintang jaya|sungei merah|asia star|sri merah|lanang|kirata|plusliner|transnasional|aeroline|cityliner|eva bus|ekspres|cargo services|kaunter|pelancongan|freesia|\bbas\b/i;

/** The taxi rank at Kuching Sentral, facing along the airport road there (its mapped edge). */
export const RANK_POSE = (() => {
  const g = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')) as GraphFile);
  const s = g.snap(RANK.x, RANK.z, 5, undefined, (e) => isStoppingEdge(g, e))[0];
  const a = g.ea[s.edge], b = g.eb[s.edge];
  return [RANK.x, RANK.z, Math.atan2(g.nx[b] - g.nx[a], g.nz[b] - g.nz[a])] as [number, number, number];
})();

/** A bus passenger's meter fare (the taxi meter of the road trip), x the dawn factor at dawn: the test's own copy. */
export const meter = (trip: number, dawn: boolean): number => (dawn ? tenSen(fareFor('taxi', trip) * ECON.fares.sentral.dawnFactor) : fareFor('taxi', trip));

/** Stop the player's car at the taxi rank, and wait for the homes (services.json) to be loaded. */
export async function toRank(page: Page): Promise<void> {
  await carTo(page, ...RANK_POSE);
  await page.waitForFunction(() => !!(window as any).__k3d.play.services, null, { timeout: 30_000 });
}

/** Bring the next bus in now, with this many passengers for taxis (as its real seconds running out would). */
export async function busNow(page: Page, pax: number): Promise<{ id: number; from: string }> {
  const bus = await page.evaluate((pax) => {
    const k = (window as any).__k3d, b = k.play.sentralDesk.buses.buses[0];
    b.pax = pax; b.arrives = k.play.time;
    return { id: b.id, from: b.from };
  }, pax);
  await page.waitForFunction((id) => (window as any).__k3d.play.sentralDesk.waiting.some((w: any) => w.busId === id), bus.id, { timeout: 10_000 });
  return bus;
}

/** The passengers waiting at the rank now. */
export interface Wait { bus: string; busId: number; shuttle: boolean; dawn: boolean; group: string; until: number }
export const waiting = (page: Page): Promise<Wait[]> => k3d(page, (k) => k.play.sentralDesk.waiting.map((w: any) => ({ bus: w.bus, busId: w.busId, shuttle: w.shuttle, dawn: w.dawn, group: w.to.group, until: w.until })));
