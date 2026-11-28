// What the ambient traffic and walkers' instanced meshes draw, matched against the simulation. P2 draws only the
// instances in view (`?lifecull`), so the tests no longer count every vehicle and walker: instead, everything whose
// middle is on screen must be drawn where it is, and nothing may be drawn that the simulation does not have.
import type { Page } from '@playwright/test';
import { frames } from './helpers.ts';

/** Ids of the walkers, driving vehicles and parked vehicles (three separate numberings). */
export interface Ids { walkers: number[]; vehicles: number[]; parked: number[] }
export interface DrawCheck {
  /** Instances of the vehicle and walker meshes, matched to a simulated one of the same kind. */
  drawn: Ids;
  /** Simulated ones on screen with no instance (as `kind:id`): must be empty. */
  missing: string[];
  /** Simulated ones whose kind has no mesh at all: must be empty. */
  noMesh: string[];
  /** Instances that match nothing simulated: must be 0. */
  stray: number;
  /** Instance counts of the contact shadows and headlight patches (0 while hidden). */
  shadows: number;
  headlights: number;
}

export function drawCheck(page: Page): Promise<DrawCheck> {
  return page.evaluate(() => {
    const k = (window as any).__k3d, l = k.life;
    const meshes: Record<string, any> = Object.fromEntries(l.render.group.children.map((o: any) => [o.name, o]));
    const count = (m: any): number => (m && m.visible ? m.count : 0);
    const v = k.camera.position.clone();
    const onScreen = (q: any) => { v.set(q.x, q.y + 1, q.z).project(k.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1; };
    type Group = keyof Ids;
    const wanted = new Map<string, { group: Group; q: any }[]>();
    const add = (mesh: string, group: Group, q: any) => { const a = wanted.get(mesh) ?? []; a.push({ group, q }); wanted.set(mesh, a); };
    for (const q of l.walkers.list) add('life-walkers', 'walkers', q);
    for (const q of l.traffic.vehicles) add(`life-vehicles-${q.kind}`, 'vehicles', q);
    for (const q of l.parked) add(`life-vehicles-${q.kind}`, 'parked', q);
    const out = { drawn: { walkers: [] as number[], vehicles: [] as number[], parked: [] as number[] }, missing: [] as string[], noMesh: [] as string[], stray: 0, shadows: count(meshes['life-shadows']), headlights: count(meshes['life-headlights']) };
    for (const name of new Set([...wanted.keys(), ...Object.keys(meshes).filter((n) => n === 'life-walkers' || n.startsWith('life-vehicles-'))])) {
      const mesh = meshes[name], left = (wanted.get(name) ?? []).slice();
      if (!mesh) { out.noMesh.push(...left.map((e) => `${name}:${e.q.id}`)); continue; }
      for (let i = 0; i < count(mesh); i++) {
        const a = mesh.instanceMatrix.array, x = a[i * 16 + 12], z = a[i * 16 + 14];
        // (1.5 m: on Low a driving vehicle is drawn a frame's travel ahead of the simulation)
        let best = -1, d = 1.5;
        left.forEach((e, j) => { const h = Math.hypot(e.q.x - x, e.q.z - z); if (h < d) { d = h; best = j; } });
        if (best < 0) { out.stray++; continue; }
        const [e] = left.splice(best, 1);
        out.drawn[e.group].push(e.q.id);
      }
      out.missing.push(...left.filter((e) => onScreen(e.q)).map((e) => `${name}:${e.q.id}`));
    }
    return out;
  });
}

/** Turn the walking camera toward (x, z), seen from the player, and let the view settle. */
export async function lookAt(page: Page, x: number, z: number): Promise<void> {
  await page.evaluate(([x, z]) => { const k = (window as any).__k3d, p = k.player.position; k.tpc.yaw = Math.atan2(p.x - x, p.z - z); }, [x, z]);
  await frames(page, 10);
}

/** A draw check looking each of four ways round from where the player stands (together they cover the whole circle). */
export async function drawCheckAround(page: Page): Promise<DrawCheck[]> {
  const yaw0: number = await page.evaluate(() => (window as any).__k3d.tpc.yaw);
  const out: DrawCheck[] = [];
  for (let i = 0; i < 4; i++) {
    await page.evaluate((yaw) => { (window as any).__k3d.tpc.yaw = yaw; }, yaw0 + (i * Math.PI) / 2);
    await frames(page, 10);
    out.push(await drawCheck(page));
  }
  await page.evaluate((yaw) => { (window as any).__k3d.tpc.yaw = yaw; }, yaw0);
  await frames(page, 10);
  return out;
}
