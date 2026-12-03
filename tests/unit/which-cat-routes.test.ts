import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import { whichCatStop } from '../../src/play/whichCatStops.ts';
import { CAT_COLUMN, GREAT_CAT } from '../../src/world/district/padungan.ts';

const data = (file: string) => JSON.parse(readFileSync('public/data/kuching/'+file+'.json','utf8'));
const spawn = data('manifest').spawn;
for (const driving of [false,true]) {
  test('connected Which Cat? stops on the '+(driving ? 'driving' : 'walking')+' graph', () => {
    const graph = new RouteGraph(data(driving ? 'drive-graph' : 'graph'));
    const options = { maxSnapStart:80,maxSnap:80,endEdge:driving ? (e:number) => isStoppingEdge(graph,e) : undefined };
    const points = ['envelope','meeting','home'].map(id => whichCatStop(id,driving,spawn)!);
    if (!driving) points.unshift(spawn);
    for (let i=1;i<points.length;i++) {
      const [a,b] = [points[i-1],points[i]];
      const route = graph.route(a.x,a.z,b.x,b.z,options);
      assert.ok(route && route.length > 0);
    }
    for (const landmark of [CAT_COLUMN,GREAT_CAT]) {
      const snap = graph.snap(landmark.x,landmark.z,25,undefined,options.endEdge)[0];
      assert.ok(snap && snap.dist < 25);
    }
  });
}

