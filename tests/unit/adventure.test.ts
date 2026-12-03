import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, cancel, journal, readJournal, respond } from '../../src/play/adventure.ts';
const tour = { id: 'sample-tour', version: 1, objectives: [
  { id: 'river', title: 'Visit the river', message: '', place: 'river', reward: 4 },
  { id: 'look', title: 'Look around', message: '', replies: [{ id: 'water', label: 'Water' }], reward: 8 },
] };
test('a landmark tour resumes, cancels and replays with durable receipts', () => {
  let j = journal(tour);
  begin(j);
  assert.equal(respond(tour,j,'river','drive').reward,4);
  j = readJournal(tour, JSON.parse(JSON.stringify(j)));
  assert.equal(respond(tour,j,'river','drive').changed,false);
  cancel(j);
  begin(j);
  assert.equal(respond(tour,j,'river','walk').reward,0);
  assert.equal(respond(tour,j,'look','water').reward,8);
  assert.equal(j.last?.earned,8);
  begin(j);
  assert.equal(respond(tour,j,'river','walk').reward,0);
  assert.equal(respond(tour,j,'look','water').reward,0);
  assert.equal(j.last?.earned,0);
  assert.equal(readJournal(tour,{...j, version:99}).last,null);
});

