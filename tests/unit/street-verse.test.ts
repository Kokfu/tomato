import test from 'node:test';
import assert from 'node:assert/strict';
import { foldLine, readVerse, verseText } from '../../src/play/streetVerse.ts';

test('three distinct folds survive reloads and open in travel order', () => {
  const book = readVerse();
  assert.ok(foldLine(book,'great-cat',1));
  assert.equal(foldLine(book,'great-cat',0),false);
  assert.equal(foldLine(book,'unknown',1),false);
  const resumed = readVerse(JSON.parse(JSON.stringify(book)));
  foldLine(resumed,'bazaar',0);
  foldLine(resumed,'waterfront',1);
  assert.equal(verseText(resumed),'At the gate, I wave back.\nMain Bazaar folds the river into a street.\nI leave a little silence on the bank.');
  assert.deepEqual(resumed.draft,[]);
  foldLine(resumed,'carpenter',0);
  assert.equal(verseText(resumed),verseText(readVerse(resumed)));
  assert.deepEqual(readVerse({draft:[{place:'constructor',choice:1}],postcard:[null]}),readVerse());
});
