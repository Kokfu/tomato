// Street fix round 3, priority 3: the east's leftovers from round 2 (docs/realism/street-fix/east-leftovers/NOTES.md),
// added to the places they belong to (place 13 Jalan Tunku Abdul Rahman, place 12 Jalan Padungan east, place 14 the
// east temples). Each item also needs its place on; this switch only gives the diagnostic that leaves them all out.
import { streetFixEnabled } from './streetfix.ts';

let off: boolean | null = null;
/** `?elfix=0` is a diagnostic (not a flag): it leaves round 3's east items out and keeps the rest of the street fix. */
export function elEnabled(): boolean {
  if (off === null) off = /[?&]elfix=0(&|$)/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');
  return streetFixEnabled() && !off;
}
/** Tests and tools: leave these items out (true) or in (false) whatever the URL says; null follows the URL again. */
export function setEastLeftoversOff(v: boolean | null): void { off = v; }
