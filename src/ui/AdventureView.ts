import type { Journal } from '../play/adventure.ts';
import { challengeLink } from '../play/challenge.ts';
import { whichCat, invitation, questions, directions } from '../play/whichCat.ts';

export interface AdventureAction { id: string; label: string; disabled?: boolean }
export interface AdventureView { eyebrow: string; title: string; lines: string[]; actions: AdventureAction[]; share?: string }
export function adventureView(j: Journal, moving: boolean, challenge: string[] | null, href: string): AdventureView {
  const r = j.run, last = j.last;
  const actions: AdventureAction[] = [];
  const add = (id: string, label: string, disabled = false) => actions.push({id,label,disabled});
  const routeNotes = (clues: string[]) => directions.filter(d => clues.includes(d.id)).map(d => d.label);
  if (!r && last) {
    const seconds = Math.floor((last.ended-last.started)/1000);
    add('start',challenge ? 'Attempt shared challenge' : 'Replay the adventure',moving);
    return { eyebrow: 'ENVELOPE DELIVERED', title: 'Which Cat?', share: challengeLink(href,last.selections) ?? undefined, lines: [
      `RM ${last.earned} earned · ${Math.floor(seconds/60)}m ${seconds%60}s · ${last.hints.length} ${last.hints.length === 1 ? 'hint' : 'hints'}`,
      'Jalan China · Great Cat of Kuching · Kuching Waterfront',
      `Travel at arrival: ${last.methods.map(m => m === 'walk' ? 'on foot' : 'by vehicle').join(' and ')}.`,
      ...routeNotes(last.selections), 'Each chapter pays once. Replay to try finding the cat with fewer clues.',
    ], actions };
  }
  if (!r) {
    add('start',moving ? 'Stop to accept' : 'Accept the envelope run',moving);
    add('dismiss','Maybe later');
    const lines = [invitation, 'Earn up to RM 22 · Drive the longer legs or explore on foot.'];
    if (challenge) lines.push('Your friend challenged you to remember these directions.', ...routeNotes(challenge));
    return { eyebrow: challenge ? 'SHARED CHALLENGE' : 'MESSAGE FROM A FRIEND', title: 'Which Cat?', lines, actions };
  }
  const o = whichCat.objectives[r.step];
  const lines = [o.message];
  if (o.select && r.requestedClues?.length) lines.push('Recall the two clues from your invitation.');
  if (o.place) { add('gps','Show optional GPS route'); if (o.id === 'home') lines.push(...routeNotes(r.selections)); }
  for (const h of o.hints ?? []) {
    add(h.id,questions[h.id]);
    if (r.hints.includes(h.id)) lines.push(h.label);
  }
  for (const a of o.replies ?? []) add(a.id,(r.selections.includes(a.id) ? '✓ ' : '')+a.label,r.selections.includes(a.id));
  add('cancel','Cancel adventure');
  return { eyebrow: `WHICH CAT?  ·  ${r.step+1} / ${whichCat.objectives.length}`, title: o.title, lines, actions };
}

