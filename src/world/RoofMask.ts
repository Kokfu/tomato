// N3-M3: the roof mask. A small orthographic depth map of the scene seen from straight above the camera, with the
// ground surfaces, trees, wires, lamps, traffic, people and the sky left out: what remains is everything rain cannot
// fall through (roofs, arcades and five-foot ways, the India Street canopy, awnings, bridges, parked cars of the
// section). Rain streaks under it are not drawn (Rain.ts) and the ground under it stays dry (nightRain.ts wetGround).
// It is drawn only while it rains or the ground is wet, when the camera has moved a fifth of its width from where it
// was last drawn, or every few seconds (chunks stream in): one depth-only pass, no colour work.
import * as THREE from 'three';
import { ROOF, noRoof } from './nightRain.ts';

/** Height of the mask camera above the focus, and how deep it sees. */
const ABOVE = 60, DEPTH = 120;

export class RoofMask {
  private target: THREE.WebGLRenderTarget;
  private cam: THREE.OrthographicCamera;
  private size: number;
  private extent: number;
  private at = new THREE.Vector2(Infinity, Infinity);
  private age = Infinity;
  private override: THREE.MeshBasicMaterial;
  /** Passes drawn (tests and profiling). */
  renders = 0;

  /** `low`: a coarser and smaller map (128 px over 72 m instead of 256 px over 96 m). */
  constructor(low: boolean) {
    this.size = low ? 128 : 256;
    this.extent = low ? 72 : 96;
    this.target = RoofMask.makeTarget(this.size);
    const h = this.extent / 2;
    this.cam = new THREE.OrthographicCamera(-h, h, h, -h, 0.5, DEPTH);
    this.cam.up.set(0, 0, -1);
    // Depth only: one program per kind of mesh (plain, instanced), whatever material the mesh has.
    this.override = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false });
  }

  /** A colour target with a depth texture of the same size; the shaders sample the depth. */
  private static makeTarget(size: number): THREE.WebGLRenderTarget {
    const depth = new THREE.DepthTexture(size, size);
    depth.type = THREE.UnsignedIntType;
    const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, depthTexture: depth, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    ROOF.uRoofMap.value = depth;
    return t;
  }

  setLow(low: boolean): void {
    const size = low ? 128 : 256, extent = low ? 72 : 96;
    if (size === this.size && extent === this.extent) return;
    // (a new target rather than setSize: resizing left the depth texture at the old size, an incomplete framebuffer)
    if (size !== this.size) { this.target.depthTexture?.dispose(); this.target.dispose(); this.target = RoofMask.makeTarget(size); }
    this.size = size; this.extent = extent;
    const h = extent / 2;
    this.cam.left = this.cam.bottom = -h; this.cam.right = this.cam.top = h;
    this.cam.updateProjectionMatrix();
    this.age = Infinity;
  }

  /** Whether the shaders use the mask now, and where it is centred (tests). */
  get state(): { on: boolean; x: number; z: number; size: number; extent: number } {
    return { on: ROOF.uRoofBox.value.w > 0, x: this.at.x, z: this.at.y, size: this.size, extent: this.extent };
  }

  /** Off: the shaders ignore the mask (dry weather). */
  disable(): void {
    ROOF.uRoofBox.value.w = 0;
    this.age = Infinity;
  }

  /**
   * Draw the mask if it is due. `wet`: rain falling or ground wet (otherwise it is switched off). `force`: draw now
   * (start-up: the programs are compiled before the first shower).
   */
  update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, focus: THREE.Vector3, dt: number, wet: boolean, force = false): void {
    if (!wet && !force) { if (ROOF.uRoofBox.value.w !== 0) this.disable(); return; }
    this.age += dt;
    // (redrawn after a fifth of its width, a little more on Low, where each redraw costs most: the streaks need only the
    // 13 m round the camera, so the mask still covers them)
    const texel = this.extent / this.size, step = this.extent * (this.size < 256 ? 0.28 : 0.2);
    if (!force && this.age < 4 && Math.abs(focus.x - this.at.x) < step && Math.abs(focus.z - this.at.y) < step) return;
    // (snapped to whole texels, so a roof edge does not crawl from one drawing to the next)
    const cx = Math.round(focus.x / texel) * texel, cz = Math.round(focus.z / texel) * texel, top = focus.y + ABOVE;
    this.at.set(cx, cz);
    this.age = 0;
    this.cam.position.set(cx, top, cz);
    this.cam.lookAt(cx, focus.y, cz);
    this.cam.updateMatrixWorld();
    this.draw(renderer, scene);
    const h = this.extent / 2;
    ROOF.uRoofBox.value.set(cx - h, cz + h, 1 / this.extent, wet ? 1 : 0);
    ROOF.uRoofY.value.set(top - this.cam.near, this.cam.far - this.cam.near, this.size);
  }

  /**
   * Start-up: draw the mask once with a plain, an instanced and a coloured-instanced triangle under it, so the few
   * programs it needs are compiled behind the loading screen and not at the first shower.
   */
  prewarm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, focus: THREE.Vector3): void {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.3, 0, 0, 0, 0, 0.3], 3));
    const mat = new THREE.MeshBasicMaterial(), g = new THREE.Group(), one = new THREE.Matrix4();
    const plain = new THREE.InstancedMesh(geo, mat, 1), coloured = new THREE.InstancedMesh(geo, mat, 1);
    plain.setMatrixAt(0, one);
    coloured.setMatrixAt(0, one);
    coloured.setColorAt(0, new THREE.Color(1, 1, 1));
    g.add(new THREE.Mesh(geo, mat), plain, coloured);
    g.traverse((o) => { o.frustumCulled = false; });
    g.position.copy(focus);
    scene.add(g);
    this.update(renderer, scene, focus, 0, false, true);
    scene.remove(g);
    plain.dispose(); coloured.dispose(); geo.dispose(); mat.dispose();
    this.disable();
  }

  private draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    const hidden: THREE.Material[] = [], gone: THREE.Object3D[] = [];
    for (const m of noRoof.materials) if (m.visible) { m.visible = false; hidden.push(m); }
    for (const o of noRoof.objects) if (o.visible) { o.visible = false; gone.push(o); }
    const prev = { target: renderer.getRenderTarget(), override: scene.overrideMaterial, bg: scene.background, auto: renderer.shadowMap.autoUpdate };
    scene.overrideMaterial = this.override;
    scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear(false, true, false);
    renderer.render(scene, this.cam);
    renderer.setRenderTarget(prev.target);
    scene.overrideMaterial = prev.override;
    scene.background = prev.bg;
    renderer.shadowMap.autoUpdate = prev.auto;
    for (const m of hidden) m.visible = true;
    for (const o of gone) o.visible = true;
    this.renders++;
  }

  dispose(): void {
    this.target.depthTexture?.dispose();
    this.target.dispose();
    this.override.dispose();
  }
}
