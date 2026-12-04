// Phone speed (docs/perf-phone/NOTES.md): building and V5 meshes keep normals as signed bytes and colours as 16-bit
// fractions; the picture must not move (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GeoBuf, packColours, packNormals } from '../../src/world/Materials.ts';
import { Buf, tileBuf } from '../../src/v5/kit.ts';

test('packed normals stay within half a degree of the float ones and colours within 1/65535', () => {
  const nor: number[] = [], col: number[] = [];
  for (let i = 0; i < 500; i++) {
    const v = new THREE.Vector3(Math.sin(i * 1.7), Math.cos(i * 0.31), Math.sin(i * 0.77 + 1)).normalize();
    nor.push(v.x, v.y, v.z);
    col.push((i % 97) / 96, (i * 7 % 101) / 100, Math.sqrt((i % 13) / 12));
  }
  const n = packNormals(nor), c = packColours(col)!;
  assert.ok(n.array instanceof Int8Array && n.normalized && n.itemSize === 3);
  assert.ok(c.array instanceof Uint16Array && c.normalized && c.itemSize === 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < 500; i++) {
    a.fromArray(nor, i * 3); b.fromBufferAttribute(n, i).normalize();
    assert.ok(a.angleTo(b) < (0.5 * Math.PI) / 180, `normal ${i}: ${a.angleTo(b)}`);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(c.getComponent(i, k) - col[i * 3 + k]) <= 1 / 65535);
  }
  // axis-aligned normals (wall tests such as abs(vWn.y) < 0.02) stay exact
  const ax = packNormals([0, 1, 0, 1, 0, 0, 0, 0, -1]);
  assert.deepEqual([...ax.array], [0, 127, 0, 127, 0, 0, 0, 0, -127]);
  // a colour out of 0..1 keeps the buffer in floats
  assert.equal(packColours([0.5, 1.2, 0]), null);
});

test('building meshes pack, other GeoBuf meshes stay float', () => {
  const g = new GeoBuf(true);
  const w = new THREE.Color(0.2, 0.4, 0.6);
  g.vert(0, 0, 0, 0, 1, 0, w, 0, 0); g.vert(1, 0, 0, 0, 1, 0, w, 1, 0); g.vert(0, 0, 1, 0, 1, 0, w, 0, 1); g.tri(0, 1, 2);
  const packed = g.build(true)!, plain = g.build()!;
  assert.ok(packed.getAttribute('normal').array instanceof Int8Array);
  assert.ok(packed.getAttribute('color').array instanceof Uint16Array);
  assert.ok(packed.getAttribute('position').array instanceof Float32Array && packed.getAttribute('uv').array instanceof Float32Array);
  assert.ok(plain.getAttribute('normal').array instanceof Float32Array && plain.getAttribute('color').array instanceof Float32Array);
});

test('tileBuf keeps every triangle once, in cells, each cell keeping its vertices in their original order', () => {
  const b = new Buf();
  // a strip of quads 0..200 m along x: 4 vertices each, two triangles
  for (let q = 0; q < 50; q++) {
    const x = q * 4, base = b.count;
    for (const [dx, z] of [[0, 0], [3, 0], [3, 1], [0, 1]]) { b.pos.push(x + dx, q * 0.1, z); b.nor.push(0, 1, 0); b.col.push(q / 50, 0.5, 1); b.uv.push(dx, z); }
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const cells = tileBuf(b, 60);
  assert.equal(cells.length, 4); // 0-60, 60-120, 120-180, 180-200 m
  const tri = (c: Buf, t: number) => [0, 1, 2].map((k) => c.pos.slice(c.idx[t * 3 + k] * 3, c.idx[t * 3 + k] * 3 + 3).join(',')).join(' ');
  const want = new Set(Array.from({ length: b.idx.length / 3 }, (_, t) => tri(b, t)));
  let n = 0;
  for (const c of cells) {
    assert.equal(c.nor.length, c.pos.length); assert.equal(c.col.length, c.pos.length); assert.equal(c.uv.length, c.count * 2);
    for (let t = 0; t < c.idx.length / 3; t++, n++) assert.ok(want.delete(tri(c, t)));
    // original order: x (then z) never steps back across a quad
    for (let i = 4; i < c.count; i += 4) assert.ok(c.pos[i * 3] > c.pos[(i - 4) * 3]);
  }
  assert.equal(n, 100); assert.equal(want.size, 0);
  assert.equal(tileBuf(b, 1000)[0], b); // one cell: the buffer itself
});

test('the HUD loses its backdrop blur on Low only, `?blur=0` / `?blur=1` override', async () => {
  const { applyHudBlur } = await import('../../src/ui/GraphicsSettings.ts');
  const cls = new Set<string>();
  const g = globalThis as any, saved = { document: g.document, location: g.location };
  g.document = { documentElement: { classList: { toggle: (c: string, on: boolean) => (on ? cls.add(c) : cls.delete(c)) } } };
  try {
    const at = (search: string, q: 'low' | 'medium' | 'high') => { g.location = { search }; applyHudBlur(q); return cls.has('noblur'); };
    assert.deepEqual([at('', 'low'), at('', 'medium'), at('', 'high')], [true, false, false]);
    assert.deepEqual([at('?blur=1', 'low'), at('?blur=0', 'high')], [false, true]);
  } finally { g.document = saved.document; g.location = saved.location; }
});
