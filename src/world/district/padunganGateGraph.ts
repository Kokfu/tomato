// Two consecutive OSM vertices per carriageway, clipped out by the generator's
// solid footprint for the paifang (way 1388131128). M5 renders and collides
// only the piers here. See docs/MAP-FIDELITY-CORRIDOR-FOLLOWUP.md for imagery.
// Leave the packed graph and every existing edge index intact.
import type { GraphFile } from '../../ui/Router.ts';
import { m5Enabled } from './m5.ts';

export function patchPadunganGateGraph(f: GraphFile): void {
  if (!m5Enabled() || f.profile !== 'drive' || f.v !== 1 || f.scale !== 10
    || f.nodes.length !== 20756 * 2 || f.edges.length !== 25390 * 6) return;

  // Decimetres, in driving order: east (69063574), west (68023796).
  const portals = [[15517, 5339], [15643, 5387], [15696, 5562], [15435, 5443]];
  const ids = [-1, -1, -1, -1];
  for (let i = 0; i < f.nodes.length; i += 2) {
    const x = f.nodes[i];
    if (x < 15435 || x > 15696) continue;
    const k = portals.findIndex(([px, pz]) => x === px && f.nodes[i + 1] === pz);
    if (k < 0) continue;
    if (ids[k] !== -1) return;
    ids[k] = i / 2;
  }
  if (ids.includes(-1)) return;

  // Match all five incident stubs, including the unnamed one-way service
  // exit (232328856) at the eastbound approach. Do not guess a direction
  // if a new extract has already repaired either gap or changed a junction.
  const secondary = f.types.indexOf('secondary'), service = f.types.indexOf('service');
  const name = f.names.indexOf('Jalan Padungan'), oneWay = 4;
  if (secondary < 0 || service < 0 || name < 0) return;
  const [eastIn, eastOut, westIn, westOut] = ids;
  // [gate node, is incoming, opposite node x/z, type, name, shape count]
  const expected = [
    [eastIn, true, 15009, 5092, secondary, name, 1],
    [eastIn, true, 15558, 5246, service, -1, 0],
    [eastOut, false, 15973, 5285, secondary, name, 2],
    [westIn, true, 16014, 5714, secondary, name, 1],
    [westOut, false, 15343, 5389, secondary, name, 0],
  ];
  const e = f.edges;
  for (let i = 0; i < e.length; i += 6) {
    const a = e[i], b = e[i + 1];
    if (!ids.includes(a) && !ids.includes(b)) continue;
    if (e[i + 3] !== oneWay) return;
    const match = expected.findIndex(([node, incoming, x, z, type, label, shapes]) => {
      const other = incoming ? a : b;
      return (incoming ? b : a) === node && f.nodes[other * 2] === x && f.nodes[other * 2 + 1] === z
        && e[i + 2] === type && e[i + 4] === label && e[i + 5] === shapes;
    });
    if (match < 0) return;
    expected.splice(match, 1);
  }
  if (expected.length !== 0) return;
  e.push(eastIn, eastOut, secondary, oneWay, name, 0, westIn, westOut, secondary, oneWay, name, 0);
}
