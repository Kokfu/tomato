import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, cancel, respond } from '../../src/play/adventure.ts';
import { whichCat } from '../../src/play/whichCat.ts';
import { freshSave2, parseSave2 } from '../../src/play/save2.ts';
import { recordIncome } from '../../src/play/ledger.ts';

test('Which Cat? restores every chapter and each wallet receipt in the same save', () => {
  let book = freshSave2();
  book.money = 37;
  const reload = () => { book = parseSave2(JSON.stringify(book))!; };
  const act = (stage: string, action: string) => {
    const r = respond(whichCat, book.adventure,stage,action);
    book.money += r.reward;
    book.earned += r.reward;
    recordIncome(book.ledger,'courier',r.reward);
    reload();
    return r;
  };
  begin(book.adventure);
  reload();
  assert.equal(act('envelope','drive').reward,4);
  assert.equal(act('envelope','walk').reward,0);
  cancel(book.adventure);
  reload();
  begin(book.adventure);
  assert.equal(act('envelope','walk').reward,0);
  assert.equal(act('riddle','column').changed,false);
  assert.equal(act('riddle','view').changed,true);
  assert.equal(act('riddle','view').changed,false);
  act('riddle','great');
  act('meeting','drive');
  act('observe','bridge');
  assert.equal(act('observe','paifang').reward,10);
  act('remember','river');
  act('remember','river');
  assert.equal(book.adventure.run?.step,4);
  act('remember','china');
  assert.equal(act('home','walk').reward,8);
  assert.equal(act('home','walk').reward,0);
  assert.equal(book.money,59);
  assert.equal(book.ledger.in.courier,22);
  assert.equal(book.adventure.last?.earned,18);
  assert.deepEqual(book.adventure.last?.methods,['walk','drive']);
  assert.deepEqual(book.adventure.last?.hints,['view']);
  begin(book.adventure);
  assert.equal(act('envelope','walk').reward,0);
  assert.equal(book.money,59);
});

test('wallet survives absent, invalid or outdated adventure state', () => {
  for (const adventure of [undefined, false, {id:'future',version:1}, {id:'which-cat',version:9},
    {id:'which-cat',version:1,run:{step:777},last:{started:'bad'},paid:'envelope'}]) {
    const book = parseSave2(JSON.stringify({...freshSave2(),money:91,adventure}))!;
    assert.equal(book.money,91);
    assert.equal(book.adventure.run,null);
    assert.equal(book.adventure.last,null);
  }
});

