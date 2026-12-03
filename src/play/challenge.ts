import { directions, whichCat } from './whichCat.ts';

/** Example: #challenge=which-cat.1.gate.river. Only two distinct, known clue IDs travel. */
export function parseChallenge(hash: string): string[] | null {
  if (hash.length > 96 || !hash.startsWith('#challenge=')) return null;
  const [mission, version, ...ids] = hash.slice(11).split('.');
  if (mission !== whichCat.id || version !== String(whichCat.version) || ids.length !== 2 ||
      ids[0] === ids[1] || !ids.every(id => directions.some(d => d.id === id))) return null;
  return directions.filter(d => ids.includes(d.id)).map(d => d.id);
}
export function challengeLink(href: string, ids: string[]): string | null {
  const hash = '#challenge=' + [whichCat.id,whichCat.version,...ids].join('.');
  if (!parseChallenge(hash)) return null;
  const url = new URL(href);
  url.search = '';
  url.hash = hash;
  return url.href;
}

