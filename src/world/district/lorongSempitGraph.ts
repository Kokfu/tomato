// Restore the missing, physically walkable section of Indian Mosque Lane (Lorong Sempit).
// OSM 196047762 was cut by the graph builder's solid-footprint filter. The current
// -1_-1 chunk actually supplies pass corridors for all four segments. Its last
// segment already reaches Jalan Gambier. Keep that edge and every existing index.
// See docs/MAP-FIDELITY-NIGHT.md. These are game paths, not visitor access hours.
import type { GraphFile } from '../../ui/Router.ts';
import { m5Enabled } from './m5.ts';

export function patchLorongSempitGraph(f: GraphFile): void {
  if (f.profile !== undefined || f.v !== 1 || f.scale !== 10 || !m5Enabled()
    || new URLSearchParams(globalThis.location?.search).get('lorong') === '0') return;

  // Fail closed on a replaced graph, a regenerated link, or a second call.
  // Check both junctions against the audited, decimetre-quantized graph.
  if (f.nodes.length !== 21600 * 2 || f.edges.length !== 26581 * 6 || f.geom.length !== 64574) return;
  const lane = 8388 * 6, kai = 9840 * 6;
  const stub = f.edges[lane], gambier = f.edges[lane + 1], kaiMouth = f.edges[kai];
  const at = (n: number, x: number, z: number) => f.nodes[2 * n] === x && f.nodes[2 * n + 1] === z;
  const footway = f.edges[lane + 2], pedestrian = f.edges[kai + 2], covered = f.edges[lane + 3];
  const name = f.edges[lane + 4];
  if (f.types[footway] !== 'footway' || covered !== 2 || f.names[name] !== 'Indian Mosque Lane'
    || f.edges[lane + 5] !== 0 || !at(stub, -1069, -2031) || !at(gambier, -1071, -2124)
    || f.types[pedestrian] !== 'pedestrian' || f.names[f.edges[kai + 4]] !== 'Lorong Kai Joo'
    || !at(kaiMouth, -1308, -1248)) return;

  // India St mall (OSM area 69928034) shares node 2064133620 with the lane
  // and 2438378460 with Kai Joo. Cross the pedestrian paving via a game-only
  // bend around the canopy column, not a new road or mapped centre line.
  const india = f.nodes.length / 2;
  f.nodes.push(-1183, -1312);
  f.edges.push(kaiMouth, india, pedestrian, covered, -1, 1);
  f.geom.push(-1250 - f.nodes[2 * kaiMouth], -1290 - f.nodes[2 * kaiMouth + 1]);
  // The three missing segments; retain both interior vertices as shape points.
  f.edges.push(india, stub, footway, covered, name, 2);
  f.geom.push(-1107 - (-1183), -1649 - (-1312), -1068 - (-1107), -1845 - (-1649));
}
