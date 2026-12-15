import type { Landmark } from '../world/types.ts';
import type { RouteGraph, RouteOptions } from './Router.ts';

export type LandmarkApproach = {
  readonly x: number;
  readonly z: number;
  readonly name: string;
  readonly mapLabel: string;
  readonly action: string;
  readonly note: string;
} & ({ readonly endWay: number } | { readonly endWay?: never; readonly endType: 'footway' });

// Existing north end of OSM way 568501299, in the walking graph's 0.1 m grid. On dry ground,
// outside the Assembly footprint. This is a public bridge approach/view, not a DUN entrance.
// Sarawak Tourism Board (bridge from Waterfront to north bank / views):
// https://www.sarawaktourism.com/web/places-to-visit/town-view/kuching/major-attractions/darul-hana-bridge
// Project engineer (pedestrian bridge and DUN views): https://www.sbp.de/en/project/darul-hana-bridge/
const DUN_VIEW: LandmarkApproach = {
  x: 269.4, z: -389.2, endWay: 568501299, name: 'Sarawak DUN viewpoint', mapLabel: 'DUN viewpoint',
  action: 'Walk to viewpoint',
  note: 'Walking ends at the north landing of Darul Hana Bridge for an exterior view, not at the Assembly entrance.',
};

// Outdoor path beside Persiaran Spring, not the entrance or the junction in the road.
// Existing OSM way 1323740758, node 12249370659 (1.5361846, 110.3571191; Nov 2026 extract),
// connected to the Simpang Tiga footbridge (232328847) and steps. The university corroborates
// the overpass approach, not a specific doorway. The 2025 Commons listing shows the west face.
// https://www.openstreetmap.org/way/1323740758
// https://www.swinburne.edu.my/docs/ssu/Student%20Guide%20Book%20%28International%29.pdf#page=3
// https://commons.wikimedia.org/wiki/File:The_Spring_Shopping_Mall_Kuching.jpg
const SPRING_WALK: LandmarkApproach = {
  x: 1404.3, z: 2467.5, endType: 'footway', name: 'The Spring footpath', mapLabel: 'Spring footpath',
  action: 'Walk to footpath',
  note: 'Walking ends on the outdoor path beside Persiaran Spring. The pin marks the mall, not an entrance.',
};

export function approachOptions(graph: RouteGraph, a: LandmarkApproach): RouteOptions {
  // The walking graph only retains way IDs for bridges and piers. Require the exact path,
  // never a nearby road. The endpoint tolerance must not limit where the walk can start.
  return a.endWay === undefined
    ? { maxSnap: 0.1, maxSnapStart: 220, endEdge: e => graph.typeOf(e) === a.endType }
    : { maxSnap: 2, endEdge: e => graph.wayOf(e) === a.endWay };
}

export function walkingApproach(landmark: Pick<Landmark, 'id' | 'osm'>): LandmarkApproach | undefined {
  if (landmark.id === 'the-spring' && landmark.osm === 'way/166091377') return SPRING_WALK;
  return landmark.id === 'dun' && landmark.osm === 'way/1357531465' ? DUN_VIEW : undefined;
}
