// N3-M1: what the game should call the place of a job, worked out here from the mapped places (public/data/.../places).
import { existsSync, readFileSync } from 'node:fs';
import { DATA } from './helpers.ts';
import { PlaceWords } from '../../src/play/placeWords.ts';
import type { Site } from '../../src/play/sites.ts';
import { GROUP_LABEL } from '../../src/play/sites.ts';

const words = new PlaceWords(async (k) => { const f = `${DATA}/places/${k}.json`; return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).places : []; });

/** "a bakery" / "Bread Corner": the place without its street, as a job says it. */
export async function placeText(s: Site): Promise<string> {
  await words.load([s]);
  const w = words.of(s);
  return w?.name || w?.word || GROUP_LABEL[s.group as keyof typeof GROUP_LABEL];
}
/** The same with its street. */
export const siteText = async (s: Site): Promise<string> => (s.group === 'landmark' ? s.name! : `${await placeText(s)}${s.street ? `, ${s.street}` : ''}`);
