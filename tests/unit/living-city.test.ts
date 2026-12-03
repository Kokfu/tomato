import test from 'node:test';
import assert from 'node:assert/strict';
import { beginStop, scoreStop } from '../../src/play/precisionStop.ts';
import { echoScore } from '../../src/play/streetEcho.ts';
import { collectStudy, studies, lightAt } from '../../src/play/lightStudy.ts';
import { CHINA } from '../../src/v5/geo.ts';

test('driving score responds to measured error, direction, speed and contact', () => {
  const car = (s:number,o:number,speed:number) => {
    const [x,z]=CHINA.toWorld(s,o);
    return {x,z,speed,heading:Math.atan2(CHINA.dx,CHINA.dz)};
  };
  assert.equal(beginStop(car(88,0,2),0),null);
  const run=beginStop(car(88,0,0),0)!;
  assert.equal(scoreStop(run,car(25,0,0),0,.5),null);
  assert.equal(scoreStop(run,car(25,0,0),0,.5)?.total,100);
  scoreStop(run,car(50,0,10),0,1);
  const score=scoreStop(run,{...car(25,2,0),heading:0},1,1)!;
  assert.ok(score.accuracy<60 && score.straight<20 && score.control<20);
});
test('only validated captions and lighting enter postcards; a first place pays once', () => {
  const photos:string[]=[];
  assert.equal(collectStudy(photos,'bazaar',lightAt(18,0),1).first,true);
  assert.equal(collectStudy(photos,'bazaar',lightAt(18,.7),0).first,false);
  assert.equal(collectStudy(photos,'bazaar','rain',0).added,false);
  assert.equal(studies([...photos,'study:toString:day:0','study:bazaar:rain:9']).length,2);
});
test('echo grades pauses independently of the first tap time', () => {
  assert.equal(echoScore([400,800,400],[20,420,1220,1620]),100);
  assert.equal(echoScore([400,800,400],[0,0,0,0]),0);
  assert.ok(echoScore([400,800,400],[0,100,250,410])<75);
});
