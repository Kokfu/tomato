import { atArrivalKerb, KERB } from '../play/airport.ts';
import { worldToGeo } from '../world/GeoProjection.ts';
import type { Landmark } from '../world/types.ts';
import type { RouteGraph, RouteOptions } from './Router.ts';

// The taxi desk already knows the modeled ground-level kerb (OSM way 233113972).
// Keep this stable map marker out of world.landmarks: that registry also drives
// fares, photo targets and tours. The terminal centroid is behind a wall.
const [lat, lon] = worldToGeo(KERB.x, KERB.z);
export const ARRIVALS: Landmark = {
  id: 'kch-arrivals-walk', name: 'Kuching Airport \u00b7 Arrivals', kind: 'Arrival Hall kerb',
  lat, lon, x: KERB.x, z: KERB.z, osm: 'way/233113972', priority: 1,
};

export function arrivalsOptions(graph: RouteGraph): RouteOptions {
  // Walk graph omits way IDs for streets. Fail closed on a closure instead of
  // silently snapping to a neighbouring lane or the raised departure deck.
  return {
    maxSnapStart: 220, maxSnap: 0.1,
    endEdge: e => graph.nameOf(e) === 'Arrival Hall' && graph.typeOf(e) === 'residential' && graph.eflags[e] === 0,
  };
}

export function reachedArrivals(p: { x: number; y: number; z: number }, wet: boolean): boolean {
  return !wet && Math.hypot(p.x - KERB.x, p.z - KERB.z) < 3 && atArrivalKerb(p.x, p.y, p.z);
}
