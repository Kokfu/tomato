// Street fix: print Main Bazaar's lot table (street fix on) as Markdown, for docs/realism/street-fix/main-bazaar/NOTES.md.
// Usage: node tools/dev/street-fix/mb-lot-table.mts [--out=docs/realism/street-fix/main-bazaar/LOT_TABLE.md]
import { writeFileSync } from 'node:fs';
import { AWN, FRONT, FRONTS_PHOTO, ORN, TOP, WIN, planFront } from '../../../src/world/district/mainBazaar.ts';
import { setStreetFix } from '../../../src/world/district/streetfix.ts';

setStreetFix(true);
const LEN: Record<string, number> = { '233690737:2': 104.7, '236495303:18': 83.9, '236495776:0': 45.9, '236495776:1': 48.4, '236495776:2': 24.3, '236495776:3': 18.4, '236495776:4': 16.0 };
const name = (o: Record<string, number>, v: number | undefined) => Object.entries(o).find(([, x]) => x === v)?.[0] ?? '';
const hex = (v: number) => `#${v.toString(16).padStart(6, '0')}`;
const STATUS = ['Approximate', 'Verified form', 'Verified'];
const out: string[] = [
  '# Main Bazaar lot table (street fix on)', '',
  'Written by `node tools/dev/street-fix/mb-lot-table.mts --out=<this file>` from `LOT_TABLE` and the photo rule in `src/world/district/mainBazaar.ts`.', '',
  '- **Verified**: the house number is painted on the lot in a photograph or comes from an addressed map record, and the facade is in a photograph.',
  '- **Verified form**: the facade is in a photograph; its number is counted from a Verified neighbour.',
  '- **Approximate**: no photograph. Drawn by the photo rule (quiet paints, two or three storeys, no board).', '',
  'Boards of mapped, addressed businesses (The Ranee at Nos 6-7 and the like) come from `PINS` and are not in this table.', '',
];
const log = (l: string) => out.push(l);
log('| No | Storeys | Wall | Joinery | Upper windows (floor by floor) | Top | Awning | Ground floor | Board | Photos | Status |');
log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const k of Object.keys(FRONTS_PHOTO)) {
  const [b, e] = k.split(':').map(Number);
  for (const l of planFront(b, e, LEN[k])) {
    const orn = l.orn ? `, ${name(ORN, l.orn)}` : '';
    log(`| ${l.no} | ${l.storeys} | ${hex(l.wall)}${l.wall2 !== undefined ? ` / ${hex(l.wall2)}` : ''} | ${hex(l.joinery)} | ${(l.win ?? []).map((w) => name(WIN, w)).join(', ')}${orn} | ${name(TOP, l.top)} | ${name(AWN, l.awning)} | ${name(FRONT, l.front)} | ${l.sign ?? ''} | ${l.photos ? `mainbazaar-${l.photos}` : ''} | ${STATUS[l.status ?? 0]} |`);
  }
}
const arg = process.argv.find((a) => a.startsWith('--out='));
if (arg) writeFileSync(arg.slice(6), out.join('\n') + '\n'); else console.log(out.join('\n'));
