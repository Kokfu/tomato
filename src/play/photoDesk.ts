// E6b (PLAN_ECONOMY.md): the photo hunt in the game: the Camera app's viewfinder, its hint four times a second (distance
// and framing only), the shutter (the photo check with line of sight, src/play/photo.ts), paying and the album. The
// rules are in photo.ts; this file is the glue. No image is made or stored.
import { tuning } from './economy.ts';
import { collect, conditions, framing, photoTargets, setViews, shoot } from './photo.ts';
import type { Album, PhotoTarget, SetView, SightRay, Vec3 } from './photo.ts';
import { Viewfinder } from '../ui/Viewfinder.ts';
import type { SubjectState } from '../ui/Viewfinder.ts';

export interface PhotoHost {
  landmarks(): readonly { id: string; kind: string; name: string; x: number; z: number }[];
  /** The terrain's height. */
  ground(x: number, z: number): number;
  /** The line of sight (CollisionWorld.sightLine). */
  ray: SightRay;
  /** Where the game's camera is and where it looks (null: no camera). */
  view(): { eye: Vec3; dir: Vec3 } | null;
  /** The player (on foot or at the wheel), for distances on the phone. */
  position(): { x: number; z: number };
  hour(): number;
  rain(): number;
  album(): Album;
  /** Money in, under Photographs. */
  credit(amount: number): void;
  save(): boolean;
  /** False while a menu, the map or OP mode is up: the viewfinder closes. */
  canUse(): boolean;
  /** Directions to a landmark (the GPS at the wheel, a walking route on foot). */
  route(t: PhotoTarget): void;
  touch: boolean;
  /** The game's toast (the shot's result). */
  toast(text: string, seconds?: number): void;
}

/** The Camera app's screen. */
export interface CameraView {
  taken: number; total: number;
  sets: (SetView & { bonusText: string })[];
  /** Landmarks not yet photographed, nearest first: "Square Tower", "240 m". */
  left: { id: string; name: string; far: string }[];
  rule: string;
}

const HINT_EVERY = 0.25;
const rm = (v: number) => `RM ${v.toFixed(2)}`;
const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);

export class PhotoDesk {
  private host: PhotoHost;
  private finder: Viewfinder;
  private list: PhotoTarget[] | null = null;
  private hint = 0;
  /** The last shot's result, for the tests: what it was, and what it paid. */
  last: { id: string | null; why: string; paid: number } | null = null;

  constructor(host: PhotoHost) {
    this.host = host;
    this.finder = new Viewfinder(() => this.shutter(), () => this.close(), host.touch);
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyC' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.finder.open || (e.target as HTMLElement | null)?.closest?.('input,textarea')) return;
      e.preventDefault();
      this.shutter();
    });
  }

  /** The public landmarks with their sizes (once the world's landmarks are in). */
  targets(): PhotoTarget[] {
    if (!this.list || !this.list.length) this.list = photoTargets(this.host.landmarks(), (x, z) => this.host.ground(x, z));
    return this.list;
  }

  get isOpen(): boolean { return this.finder.open; }

  open(): void {
    if (!this.host.canUse()) return;
    this.finder.show(true);
    this.hint = HINT_EVERY;
    this.tick();
  }

  close(): void { this.finder.show(false); }

  /** Every frame (cheap): the viewfinder's hint four times a second while it is open. */
  update(dt: number): void {
    if (!this.finder.open) return;
    if (!this.host.canUse()) { this.close(); return; }
    if ((this.hint -= dt) <= 0) { this.hint = HINT_EVERY; this.tick(); }
  }

  private tick(): void {
    const list = this.targets(), album = this.host.album(), v = this.host.view();
    this.finder.setCount(`${album.shots.filter((id) => list.some((t) => t.id === id)).length}/${list.length}`);
    const f = v && framing(list, v.eye, v.dir);
    let text = 'No landmark in frame', state: SubjectState = 'none';
    if (f) {
      const d = metres(f.check.dist);
      if (f.check.why === 'far') { text = `${f.target.name} · ${d}: too far (within ${metres(f.target.far)})`; state = 'out'; }
      else if (f.check.why === 'near') { text = `${f.target.name} · ${d}: too close`; state = 'out'; }
      else if (album.shots.includes(f.target.id)) { text = `${f.target.name} · ${d} · in the album`; state = 'have'; }
      else { text = `${f.target.name} · ${d}`; state = 'ok'; }
    }
    this.finder.setSubject(text, state);
  }

  /** The shutter: the photo check with line of sight, then the album and the pay. Returns what it says. */
  shutter(): string {
    const v = this.host.view(), list = this.targets(), album = this.host.album();
    if (!v) return '';
    const shot = shoot(list, v.eye, v.dir, this.host.ray, album.shots);
    let text: string, paid = 0;
    if (!shot.target) {
      const n = shot.near;
      text = !n ? 'No landmark in frame. Aim at one of the city’s landmarks.'
        : n.check.why === 'blocked' ? `${n.target.name} is behind a building from here: find a clear view.`
        : n.check.why === 'far' ? `Too far from ${n.target.name} (${metres(n.check.dist)}): get within ${metres(n.target.far)}.`
        : `Too close to ${n.target.name}: step back.`;
      this.last = { id: null, why: n?.check.why ?? 'none', paid: 0 };
      this.host.toast(text, 4);
      return text;
    }
    const t = shot.target, known = list.map((x) => x.id);
    const when = conditions(this.host.hour(), this.host.rain());
    const got = collect(album, t.id, when, known);
    paid = got.paid;
    const sets = setViews(album, known), taken = album.shots.filter((id) => known.includes(id)).length;
    const extra: string[] = [];
    for (const [flag, id, word] of [[got.night, 'night', 'night'], [got.rain, 'rain', 'rain']] as const) {
      const s = sets.find((x) => x.id === id);
      if (flag && s && !got.sets.some((x) => x.id === id)) extra.push(`A ${word} shot: ${s.have} of ${s.need} for ${s.title}.`);
    }
    for (const s of got.sets) extra.push(`${s.title} complete: ${rm(s.bonus)} bonus.`);
    text = got.first ? `Photo of ${t.name}: +${rm(tuning('photo').landmark)}. ${taken} of ${list.length} in the album.`
      : got.night || got.rain ? `${t.name} again, ${got.night ? 'at night' : 'in the rain'}: nothing paid for the landmark.`
      : `${t.name} is already in the album: nothing paid.`;
    if (extra.length) text += ` ${extra.join(' ')}`;
    if (paid > 0) this.host.credit(paid);
    const changed = got.first || got.night || got.rain || got.sets.length > 0;
    if (changed && !this.host.save()) text += ' Kept in this tab.';
    this.last = { id: t.id, why: got.first ? 'new' : 'have', paid };
    this.finder.flashOnce();
    this.host.toast(text, extra.length ? 6 : 4);
    this.tick();
    return text;
  }

  /** The Camera app. */
  view(): CameraView {
    const list = this.targets(), album = this.host.album(), p = this.host.position(), known = list.map((t) => t.id), photo = tuning('photo');
    const left = list.filter((t) => !album.shots.includes(t.id)).map((t) => ({ t, d: Math.hypot(t.x - p.x, t.z - p.z) })).sort((a, b) => a.d - b.d);
    return {
      taken: album.shots.filter((id) => known.includes(id)).length, total: list.length,
      sets: setViews(album, known).map((s) => ({ ...s, bonusText: rm(s.bonus) })),
      left: left.slice(0, 5).map(({ t, d }) => ({ id: t.id, name: t.name, far: metres(d) })),
      rule: `${rm(photo.landmark)} a landmark, the first time it is photographed; ${rm(photo.setBonus)} for a set (${rm(photo.smallSetBonus)} for ${photo.nightShots} at night, ${photo.rainShots} in the rain). Close enough, in frame and not behind a building.`,
    };
  }

  /** Directions to a landmark of the list. */
  routeTo(id: string): void {
    const t = this.targets().find((x) => x.id === id);
    if (t) this.host.route(t);
  }
}
