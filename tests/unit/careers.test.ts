import test from 'node:test';
import assert from 'node:assert/strict';
import { arrive, arrived, goalOf, startJob, type Offer } from '../../src/play/missions.ts';
import { freshSave2,parseSave2 } from '../../src/play/save2.ts';
import { careerProfile } from '../../src/play/profile.ts';
import { pullProof } from '../../src/play/studio.ts';
import { meet, readEncounters } from '../../src/play/encounters.ts';

const site = {x:0,z:0,group:'food'} as const;
const offer:Offer = {id:1,kind:'delivery',fare:10,approach:0,trip:400,firstLeg:100,from:site,to:{...site,x:400},via:{...site,x:100},priority:'hot'};

test('two orders resume at the unpaid leg with the original first-stop bonus',() => {
  const s = freshSave2(), j = startJob(offer);
  assert.equal(arrive(j),null);
  assert.equal(goalOf(j).x,100);
  assert.equal(arrive(j),null);
  s.activeJob=j;
  const resumed=parseSave2(JSON.stringify(s))!.activeJob!;
  assert.equal(goalOf(resumed).x,400);
  assert.equal(arrive(resumed)?.total,15);
  resumed.crashes=1;
  assert.equal(arrive(resumed)?.total,12);
  assert.equal(arrived(0,0,-8,site,null),false);
});

test('returning driver carries records and local plates cannot be paid or signed twice',() => {
  const s=freshSave2();
  s.jobs.taxi=2;
  assert.match(careerProfile(s).next,/Inez now/);
  s.passport.stamps=['bazaar','waterfront'];
  const pull=(type:string[]) => pullProof(s.passport.stamps,s.photos,'bazaar','waterfront',type);
  assert.match(pull(['bazaar','waterfront']),/reversed/);
  assert.match(pull(['waterfront','bazaar']),/signed/);
  assert.match(pull(['waterfront','bazaar']),/unprinted/);
  assert.deepEqual(parseSave2(JSON.stringify(s))!.photos,s.photos);
});

test('guide unlocks the mystery and both clue orders survive reload and stale replies',() => {
  for (const [route,stops] of [['shutters',['carpenter','waterfront']],['ripples',['waterfront','carpenter']]] as const) {
    let s=readEncounters(), here='bazaar';
    const act=(id:string,action:string) => meet(s,id,action,{here:k=>k===here,wet:false,now:1000});
    assert.equal(act('proof','accept').changed,false);
    here='waterfront'; act('guide','accept'); act('guide','river'); here='bazaar';
    assert.match(act('guide','retry-0').message,/water/);
    assert.equal(act('guide','deliver-0').reward,8);
    act('proof','accept'); act('proof',route); here=stops[0];
    assert.equal(act('proof','deliver-0').reward,0);
    s=readEncounters(JSON.parse(JSON.stringify(s))); here=stops[1];
    assert.equal(act('proof','deliver-1').reward,14);
    assert.equal(act('proof','deliver-1').reward,0);
  }
});

test('quiet and private fares pay for comfort at any pace',() => {
  for (const [passenger,tip] of [['mei',3],['rafi',4],['inez',8]] as const) {
    const j=startJob({...offer,kind:'taxi',via:undefined,passenger});
    arrive(j); j.time=2000;
    assert.equal(arrive(j)?.tip,tip);
    j.crashes=1;
    assert.equal(arrive(j)?.tip,tip/2);
    j.crashes=2;
    assert.equal(arrive(j)?.tip,0);
  }
});

test('cancelling or replaying local work cannot reclaim a prior handoff',() => {
  const state=readEncounters();
  let now=1000,here='waterfront';
  const act=(action:string) => meet(state,'guide',action,{here:id=>id===here,now,wet:false});
  act('accept'); act('river'); assert.equal(act('cancel').reward,0);
  here='bazaar'; assert.equal(act('deliver-0').reward,0);
  now+=60001; here='waterfront'; act('accept'); act('joinery');
  here='carpenter'; assert.equal(act('deliver-0').reward,10);
  assert.equal(act('deliver-0').reward,0);
  now+=1800001; here='waterfront'; assert.equal(act('accept').changed,false);
  assert.equal(state.done.guide,1);
});
