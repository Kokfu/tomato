import assert from 'node:assert/strict';
import test from 'node:test';
import { dailyStops, malaysiaDay, readDaily, visitDaily } from '../../src/play/daily.ts';

test('Malaysia midnight, migration, no repeat payouts on reload or clock rollback', () => {
  const now = Date.parse('2026-12-02T16:00:00Z'), day = malaysiaDay(now);
  assert.equal(malaysiaDay(now-1),'2026-12-02');
  assert.equal(day,'2026-12-03');
  const stops = dailyStops(day), book = readDaily({[day]:0,'2026-02-31':3});
  assert.equal(Object.keys(book).length,1);
  assert.equal(visitDaily(book,day,stops[1],now).changed,true);
  assert.equal(visitDaily(book,day,stops[0],now).reward,4);
  assert.equal(visitDaily(book,day,stops[0],now+86400_000).changed,false);
  assert.equal(visitDaily(readDaily(book),day,stops[1],now).changed,false);
});
