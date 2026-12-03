// Gameplay-04 review fixes: the Jalan China short round pays once a Malaysia day for each kind, a street question's
// right reply is not always on the same side, and Mira's and Inez's stories are told once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { claimStarter, LANE_ALONG, readJob, starterOpen, startJob, type Offer } from '../../src/play/missions.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import { availableEncounters, encounters, meet, questionActions, readEncounters } from '../../src/play/encounters.ts';
import { careerProfile } from '../../src/play/profile.ts';
import { incomeRows, parseLedger, emptyLedger } from '../../src/play/ledger.ts';
import { isStoppingEdge, RouteGraph } from '../../src/ui/Router.ts';
import { CHINA } from '../../src/v5/geo.ts';

// (23:59 on 3 December and 00:00 on 4 December in Malaysia)
const before = Date.parse('2026-12-03T15:59:00Z'), after = Date.parse('2026-12-03T16:00:00Z');

test('the short round is paid once a Malaysia day for each kind, and the claim is saved', () => {
  const s = freshSave2();
  assert.equal(starterOpen(s.trials, 'delivery', before), true);
  claimStarter(s.trials, 'delivery', before);
  assert.equal(starterOpen(s.trials, 'delivery', before), false);
  assert.equal(starterOpen(s.trials, 'taxi', before), true);
  const back = parseSave2(JSON.stringify(s))!;
  assert.equal(starterOpen(back.trials, 'delivery', before), false);
  assert.equal(starterOpen(back.trials, 'delivery', after), true);
  claimStarter(back.trials, 'delivery', after);
  // (a clock turned back does not open an earlier day again)
  assert.equal(starterOpen(back.trials, 'delivery', before), false);
});

test('a save from before the rule loads with the round open', () => {
  const old = { ...freshSave2(), trials: { precision: 80 } };
  const back = parseSave2(JSON.stringify(old))!;
  assert.deepEqual(back.trials, { precision: 80 });
  assert.equal(starterOpen(back.trials, 'delivery'), true);
  assert.equal(starterOpen(back.trials, 'taxi'), true);
});

test('a short round in hand is still a starter job after a reload', () => {
  const site = { x: 0, z: 0, group: 'landmark' } as const;
  const offer: Offer = { id: 1, kind: 'taxi', starter: true, from: site, to: { ...site, x: 66 }, via: { ...site, x: 33 }, approach: 0, trip: 66, firstLeg: 33, fare: 6 };
  assert.equal(readJob(JSON.parse(JSON.stringify(startJob(offer))))!.offer.starter, true);
  assert.equal(readJob(startJob({ ...offer, starter: undefined }))!.offer.starter, false);
});

test('each stop of the short round is further than two arrival reaches from the others on the road', () => {
  const g = new RouteGraph(JSON.parse(readFileSync('public/data/kuching/drive-graph.json', 'utf8')));
  const stops = LANE_ALONG.map((along) => {
    const [x, z] = CHINA.toWorld(along, 0);
    return { raw: { x, z }, road: g.snap(x, z, 160, undefined, (e) => isStoppingEdge(g, e))[0] };
  });
  for (let i = 0; i < stops.length; i++) for (let j = i + 1; j < stops.length; j++) {
    for (const a of [stops[i].raw, stops[i].road]) for (const b of [stops[j].raw, stops[j].road]) {
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 28, `stops ${i} and ${j}`);
    }
  }
});

test('the right reply is first for some questions and second for others, the same on every redraw', () => {
  const first = new Set<boolean>();
  for (const e of encounters) for (const route of e.routes) route.stops.forEach((stop, step) => {
    const q = e.questions?.[stop];
    if (!q) return;
    const shown = questionActions(e.id, stop, step, q);
    assert.deepEqual(questionActions(e.id, stop, step, q), shown);
    assert.deepEqual(shown.map((a) => a.id + ' ' + a.label).sort(), ['deliver-' + step + ' ' + q.answer, 'retry-' + step + ' ' + q.other]);
    first.add(shown[0].id.startsWith('deliver'));
  });
  assert.equal(first.size, 2);
  // Mira's first request has one question on each route: they differ, so its side cannot be learnt from the other
  const side = (stop: string) => questionActions('guide', stop, 0, encounters[0].questions![stop])[0].id;
  assert.notEqual(side('bazaar'), side('carpenter'));
});

test('the story reward has its own Wallet line, and older receipts keep theirs', () => {
  const ledger = parseLedger({ in: { courier: 14, stories: 14 } });
  assert.deepEqual(incomeRows(emptyLedger(), ledger).map((r) => [r.label, r.all]), [['Courier rounds', 14], ['Stories & commissions', 14]]);
});

/** A player who stands at one stop and talks to the people there, much later than any cooldown. */
function visitor(state = readEncounters()) {
  const at = { stop: 'waterfront', now: 10_000_000 };
  const meeting = () => ({ here: (s: string) => s === at.stop, wet: false, now: at.now });
  return {
    state, at,
    offered: (stop: string) => { at.stop = stop; return availableEncounters(state, meeting()).map((e) => e.id); },
    act: (stop: string, id: string, action: string) => { at.stop = stop; return meet(state, id, action, meeting()); },
  };
}

test('Mira then Inez, each once: Inez unlocks after Mira, and neither comes back', () => {
  const v = visitor();
  assert.equal(v.offered('bazaar').includes('proof'), false);
  v.act('waterfront', 'guide', 'accept'); v.act('waterfront', 'guide', 'river');
  assert.equal(v.act('bazaar', 'guide', 'deliver-0').reward, 8);
  assert.equal(v.offered('bazaar').includes('proof'), true);
  v.at.now += 3_600_000;
  assert.equal(v.offered('waterfront').includes('guide'), false);
  assert.equal(v.act('waterfront', 'guide', 'accept').changed, false);
  v.act('bazaar', 'proof', 'accept'); v.act('bazaar', 'proof', 'ripples');
  v.act('waterfront', 'proof', 'deliver-0');
  assert.equal(v.act('carpenter', 'proof', 'deliver-1').reward, 14);
  v.at.now += 3_600_000;
  assert.equal(v.offered('bazaar').includes('proof'), false);
  assert.equal(v.act('bazaar', 'proof', 'accept').changed, false);
  // (the other requests still come round again)
  assert.equal(v.offered('waterfront').includes('visitor'), true);
});

test('an old save that finished the stories is not offered them, and shows them as complete', () => {
  const old = { ...freshSave2(), encounters: { active: null, done: { guide: 2, proof: 1 }, cooldown: { guide: 5, proof: 5 } } };
  const back = parseSave2(JSON.stringify(old))!;
  const v = visitor(back.encounters);
  assert.equal(v.offered('waterfront').includes('guide'), false);
  assert.equal(v.offered('bazaar').includes('proof'), false);
  assert.deepEqual(careerProfile(back).stories, { guide: true, proof: true });
  assert.deepEqual(careerProfile(freshSave2()).stories, { guide: false, proof: false });
});

test('a save part-way through either story resumes and is paid once', () => {
  for (const [active, done, finish, pay] of [
    [{ id: 'guide', route: 'joinery', step: 0 }, {}, 'carpenter', 10],
    [{ id: 'proof', route: 'shutters', step: 1 }, { guide: 1 }, 'waterfront', 14],
  ] as const) {
    const v = visitor(readEncounters({ active, done, cooldown: {} }));
    assert.deepEqual(v.state.active, active);
    assert.equal(v.act(finish, active.id, 'deliver-' + active.step).reward, pay);
    assert.equal(v.act(finish, active.id, 'deliver-' + active.step).reward, 0);
    v.at.now += 3_600_000;
    assert.equal(v.offered(encounters.find((e) => e.id === active.id)!.origin).includes(active.id), false);
  }
});

test('a story put aside can be taken up again', () => {
  const v = visitor();
  v.act('waterfront', 'guide', 'accept'); v.act('waterfront', 'guide', 'cancel');
  v.at.now += 60_001;
  assert.equal(v.offered('waterfront').includes('guide'), true);
});
