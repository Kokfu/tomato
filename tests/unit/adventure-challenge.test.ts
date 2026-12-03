import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChallenge, challengeLink } from '../../src/play/challenge.ts';

import { begin, respond } from '../../src/play/adventure.ts';
import { whichCat } from '../../src/play/whichCat.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';

test('a challenge carries only the adventure version and two known return clues', () => {
  const link = challengeLink('https://example.test/game/?other=private#old',['china','river']);
  assert.equal(link,'https://example.test/game/#challenge=which-cat.1.china.river');
  assert.deepEqual(parseChallenge(new URL(link!).hash),['china','river']);
  for (const hash of ['#challenge=which-cat.2.china.river','#challenge=other.1.china.river',
    '#challenge=which-cat.1.china.china','#challenge=which-cat.1.china.reward',
    '#challenge=which-cat.1.china.river.22','#challenge=which-cat.1.%3Cscript%3E.river']) {
    assert.equal(parseChallenge(hash),null);
  }
});

test('shared clues restore with the local run and never skip an objective', () => {
  let book = freshSave2();
  const ids = parseChallenge('#challenge=which-cat.1.gate.river')!;
  const run = begin(book.adventure);
  run.requestedClues = ids;
  book = parseSave2(JSON.stringify(book))!;
  assert.equal(book.money,0);
  assert.deepEqual(book.adventure.run?.requestedClues,ids);
  assert.equal(respond(whichCat,book.adventure,'remember','river').changed,false);
  for (const [stage,action] of [['envelope','walk'],['riddle','great'],['meeting','walk'],['observe','paifang']]) {
    respond(whichCat,book.adventure,stage,action);
  }
  assert.equal(respond(whichCat,book.adventure,'remember','china').changed,false);
  respond(whichCat,book.adventure,'remember','gate');
  respond(whichCat,book.adventure,'remember','river');
  assert.equal(book.adventure.run?.step,5);
});

