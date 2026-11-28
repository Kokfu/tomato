// Merge of the icons into P1: a chunk object that the main thread must keep a hand on after the chunk worker built it
// (for example to switch it on and off with the hour). The worker cannot hand over a reference, so the builder tags the
// object with `userData.k3dAdopt = '<name>'` and registers an adopter of that name; `deserializeObjects` calls it for each
// tagged object it rebuilds on the main thread. A builder that runs on the main thread calls `adopt` itself.
import type * as THREE from 'three';

const adopters = new Map<string, (o: THREE.Object3D) => void>();

/** Register what the main thread does with an object tagged `name` (once per module, at load). */
export function adopter(name: string, f: (o: THREE.Object3D) => void): void { adopters.set(name, f); }

/** Tag an object built by a chunk builder; in the thread that built it, hand it to its adopter at once. */
export function adopt(o: THREE.Object3D, name: string): void {
  o.userData.k3dAdopt = name;
  adopters.get(name)?.(o);
}

/** Hand a rebuilt object to its adopter, if it is tagged (serialize.ts). */
export function adoptRebuilt(o: THREE.Object3D): void {
  const name = o.userData.k3dAdopt as string | undefined;
  if (name) adopters.get(name)?.(o);
}
