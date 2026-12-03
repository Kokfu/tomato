import { STREET } from '../v5/geo.ts';
import { CAT_COLUMN, GREAT_CAT } from '../world/district/padungan.ts';
import { whichCatStop } from './whichCatStops.ts';
import { arrived } from './missions.ts';
import { readVerse, type VerseBook } from './streetVerse.ts';

interface Point { x: number; z: number }
export interface Stamp {
  id: string; name: string; seal: string; line: string; at: Point; reach?: number;
  observation?: { question: string; options: string[]; answer: string };
}
export interface Passport { v: 1; stamps: string[]; notes: string[]; verse: VerseBook }
export const STAMP_REWARD = 2;

export function stamps(spawn: Point): Stamp[] {
  const [x,z] = STREET[2];
  return [
    { id: 'waterfront', name: 'Kuching Waterfront', seal: '≈', line: 'Begin your book beside the river.', at: spawn },
    { id: 'bazaar', name: 'Jalan Main Bazaar', seal: '▤', line: 'Find the street between the shophouses and the promenade.', at: whichCatStop('home', true, spawn)!, reach: 32 },
    { id: 'carpenter', name: 'Carpenter Street', seal: '⌂', line: 'Take a walk between the rows of shophouses.', at: {x,z} },
    { id: 'column', name: 'Padungan Cat Column', seal: '♜', line: 'Look for the cats around the foot of the column.', at: CAT_COLUMN,
      observation: { question: 'How many cats sit around the base?', options: ['Two', 'Four', 'Six'], answer: 'Four' } },
    { id: 'great-cat', name: 'Great Cat of Kuching', seal: '✧', line: 'At the Padungan gate, look for a greeting.', at: GREAT_CAT,
      observation: { question: 'How does the big white cat greet you?', options: ['A curled tail', 'A raised paw', 'A tilted head'], answer: 'A raised paw' } },
  ];
}

export function readPassport(raw?: unknown): Passport {
  const p = raw as Partial<Passport> | undefined;
  const ids = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((s): s is string =>
    typeof s === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(s)).slice(0,128))] : [];
  const collected = p?.v === 1 ? ids(p.stamps) : [];
  return { v:1, stamps:collected, notes:ids(p?.notes).filter(id => collected.includes(id)), verse:readVerse(p?.v === 1 ? p.verse : undefined) };
}

export function canStamp(stamp: Stamp, position: Point, speed: number): boolean {
  return arrived(position.x, position.z, Math.abs(speed), stamp.at, null, stamp.reach ?? 25);
}

export function collectStamp(book: Passport, stamp: Stamp, position: Point, speed: number): number {
  if (book.stamps.includes(stamp.id) || !canStamp(stamp,position,speed)) return 0;
  book.stamps.push(stamp.id);
  return STAMP_REWARD;
}

export function recordObservation(book: Passport, stamp: Stamp, position: Point, speed: number, answer: string): boolean {
  if (!stamp.observation || !book.stamps.includes(stamp.id) || book.notes.includes(stamp.id)
      || !canStamp(stamp,position,speed) || answer !== stamp.observation.answer) return false;
  book.notes.push(stamp.id);
  return true;
}
