import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARRIVALS, arrivalsOptions, reachedArrivals } from '../../src/ui/airportWalk.ts';
import { progressOnRoute, RouteGraph } from '../../src/ui/Router.ts';
import { KERB, kerbXZ, deckY, onDepartureDeck } from '../../src/play/airport.ts';
import { worldToGeo } from '../../src/world/GeoProjection.ts';
import type { Landmark } from '../../src/world/types.ts';

const read = (name: string) => JSON.parse(readFileSync('public/data/kuching/' + name + '.json', 'utf8'));
const { spawn } = read('manifest');
const graph = new RouteGraph(read('graph'));
const walk = () => graph.route(spawn.x, spawn.z, ARRIVALS.x, ARRIVALS.z, arrivalsOptions(graph));

test('Arrivals shortcut uses the exact existing phone kerb, not a new job/tour landmark', () => {
  assert.ok(!read('landmarks').some((l: Landmark) => l.id === ARRIVALS.id));
  assert.deepEqual([ARRIVALS.x, ARRIVALS.z], [KERB.x, KERB.z]);
  assert.deepEqual([ARRIVALS.lat, ARRIVALS.lon], worldToGeo(KERB.x, KERB.z));
  const route = walk()!;
  assert.deepEqual(route, graph.route(spawn.x, spawn.z, KERB.x, KERB.z));
  assert.equal(graph.nameOf(route.end.edge), 'Arrival Hall');
  assert.ok(route.length > 9600 && route.length < 9650);
  assert.ok(route.end.dist < 0.01);
  graph.block('qa-kerb', [route.end.edge]);
  try {
    assert.equal(walk(), null, 'never substitute another lane');
    assert.ok(graph.route(spawn.x, spawn.z, KERB.x, KERB.z)!.end.dist > 3);
  } finally { graph.unblock('qa-kerb'); }
  assert.deepEqual(walk(), route);
});

test('only dry Arrivals ground within 3 m counts, even with no route or 0 m remaining', () => {
  const [x, z] = kerbXZ(75, 0), y = deckY(75);
  const route = walk()!;
  assert.ok(onDepartureDeck(x, y, z));
  assert.ok(route.length - progressOnRoute(route, x, z).along < 0.01, 'reproduce false arrival on upper level');
  assert.equal(reachedArrivals({ x, y, z }, false), false);
  assert.equal(reachedArrivals({ ...KERB, y }, false), false);
  assert.equal(reachedArrivals({ ...KERB, y: 20 }, true), false);
  assert.equal(reachedArrivals({ ...KERB, y: 20, x: KERB.x + 3 }, false), false);
  assert.equal(reachedArrivals({ ...KERB, y: 20 }, false), true);
});
