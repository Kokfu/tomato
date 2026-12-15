import type { Landmark } from '../world/types.ts';

export interface LandmarkApproach {
  readonly x: number;
  readonly z: number;
  readonly name: string;
  readonly mapLabel: string;
  readonly endWay: number;
  readonly note: string;
}

// Existing north end of OSM way 568501299, in the walking graph's 0.1 m grid. On dry ground,
// outside the Assembly footprint. This is a public bridge approach/view, not a DUN entrance.
// Sarawak Tourism Board (bridge from Waterfront to north bank / views):
// https://www.sarawaktourism.com/web/places-to-visit/town-view/kuching/major-attractions/darul-hana-bridge
// Project engineer (pedestrian bridge and DUN views): https://www.sbp.de/en/project/darul-hana-bridge/
const DUN_VIEW: LandmarkApproach = {
  x: 269.4, z: -389.2, endWay: 568501299, name: 'Sarawak DUN viewpoint', mapLabel: 'DUN viewpoint',
  note: 'Walking ends at the north landing of Darul Hana Bridge for an exterior view, not at the Assembly entrance.',
};

export function walkingApproach(landmark: Pick<Landmark, 'id' | 'osm'>): LandmarkApproach | undefined {
  return landmark.id === 'dun' && landmark.osm === 'way/1357531465' ? DUN_VIEW : undefined;
}
