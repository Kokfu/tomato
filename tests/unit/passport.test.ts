import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { collectStamp, readPassport, recordObservation, stamps } from '../../src/play/passport.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import { RouteGraph, isStoppingEdge } from '../../src/ui/Router.ts';
import { arrive, startJob, payout } from '../../src/play/missions.ts';

const data = (name:string) => JSON.parse(readFileSync('public/data/kuching/'+name+'.json','utf8'));
const spawn = data('manifest').spawn, pages = stamps(spawn);
test('old saves retain their wallet and start with an empty passport', () => {
  const old = {...freshSave2(),passport:undefined,money:37.5};
  const loaded = parseSave2(JSON.stringify(old))!;
  assert.equal(loaded.money,37.5);
  assert.deepEqual(loaded.passport,readPassport());
});

test('every stamp and field note is local, slow and persistent', () => {
  const state = freshSave2(), book = state.passport;
  for (const page of pages) {
    assert.equal(collectStamp(book,page,{x:page.at.x+(page.reach ?? 25)+1,z:page.at.z},0),0);
    assert.equal(collectStamp(book,page,page.at,-8),0);
    assert.equal(collectStamp(book,page,page.at,0),2);
    assert.equal(collectStamp(book,page,page.at,0),0);
    if (page.observation) {
      assert.equal(recordObservation(book,page,page.at,0,'wrong'),false);
      assert.equal(recordObservation(book,page,page.at,0,page.observation.answer),true);
      assert.equal(recordObservation(book,page,page.at,0,page.observation.answer),false);
    }
  }
  const restored = parseSave2(JSON.stringify(state))!;
  assert.deepEqual(restored.passport,book);
  assert.equal(collectStamp(restored.passport,pages[0],spawn,0),0);
});

test('five collection radii reach connected walking paths and public streets', () => {
  const walk = new RouteGraph(data('graph')), drive = new RouteGraph(data('drive-graph'));
  for (const page of pages.slice(1)) {
    const {x,z} = page.at;
    const route = walk.route(spawn.x,spawn.z,x,z,{maxSnap:25,maxSnapStart:60});
    assert.ok(route,page.name);
    assert.ok(drive.snap(x,z,25,undefined,e => isStoppingEdge(drive,e)).length,page.name);
  }
});

test('a new fictional field note needs only a stamp definition', () => {
  const extra = {...pages[0], id:'test-river-sketch', observation:{
    question:'Which mark did the fictional artist leave?', options:['A paw','A feather'], answer:'A paw',
  }};
  const book = readPassport();
  assert.equal(collectStamp(book,extra,extra.at,0),2);
  assert.equal(recordObservation(book,extra,extra.at,0,'A paw'),true);
  assert.deepEqual(readPassport(book).notes,['test-river-sketch']);
});

test('spills after pickup cost the laksa tip and time alone never does', () => {
  const job = startJob({id:1,kind:'delivery',soup:true,fare:10,trip:200,approach:100,
    from:{x:0,z:0,group:'food'},to:{x:200,z:0,group:'office'}});
  job.crashes = 1;
  arrive(job);
  job.time = 3000;
  assert.equal(payout(job).total,14);
  job.crashes++;
  assert.equal(payout(job).total,10);
});
