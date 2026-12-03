/** A Malaysia calendar day has a fixed UTC+8 offset. Only the civil date travels in a challenge ID. */
export const malaysiaDay = (now = Date.now()) => new Date(now+8*3600_000).toISOString().slice(0,10);
const stops = ['waterfront','bazaar','carpenter'];
export function dailyStops(day: string): string[] {
  const index = Math.floor(Date.parse(day+'T00:00:00Z')/86400_000);
  const first = ((index % 3)+3)%3;
  return [stops[first],stops[(first+1+(Math.abs(index)%2))%3]];
}
export type DailyBook = Record<string,number>;
export function readDaily(raw: unknown): DailyBook {
  const out: DailyBook = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [day,mask] of Object.entries(raw)) {
    if (/^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) &&
        new Date(day).toISOString().slice(0,10) === day && [0,1,2,3].includes(mask)) out[day] = mask;
  }
  return out;
}
export function visitDaily(book: DailyBook, day: string, stop: string, now = Date.now()) {
  if (day !== malaysiaDay(now) || !Object.hasOwn(book,day)) return { changed:false, reward:0 };
  const index = dailyStops(day).indexOf(stop), old = book[day] ?? 0;
  if (index < 0 || (old & (1<<index))) return { changed:false, reward:0 };
  book[day] = old | (1<<index);
  return { changed:true, reward:book[day] === 3 ? 4 : 0 };
}
