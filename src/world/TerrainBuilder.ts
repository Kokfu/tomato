import * as THREE from 'three';
import { CHUNK_SIZE, CELL, QUANT } from './config.ts';
import type { AreaData, ChunkData, RoadData, RoadType } from './types.ts';
import { AREA_KINDS, BUILDING_KINDS, ROAD_STYLE, ROAD_TYPES } from './types.ts';
import type { BuildContext } from './ChunkManager.ts';
import { MB_LINE, MB_NORTH } from './district/mainBazaar.ts';
import { stationOfChunk } from './district/props.ts';
import { roadsEnabled, roadWidthCm, ROAD_DEEP_TUNNEL } from './roadsFlag.ts';
import { paintAirfield, paintWestLawn } from './district/airport.ts';
import { CR_SQUARE, crEnabled } from './district/courtRiver.ts';
import { canopyEnabled, crownRadius, decodeCanopy } from './canopy.ts';
import { kampungLane, vergeRows, VERGE_RULE } from './roadside.ts';
import { genEnabled } from './district/streetfix.ts';
import { realMapEnabled, decodeLandCover, vegLayer, bareLayer, builtLayer, LC_COLOURS, LC_NODES, LC_STEP, type LandCoverNode } from './landcover.ts';

/**
 * Hues of the land-use map (N1-M2). The terrain shader reads the surface from the hue: green = grass, warm = bare earth
 * or sand, grey = concrete and paving (src/world/Materials.ts, `ground`), and lays the matching photograph over it.
 * Ground with no mapped land use is rough grass over red earth, which is what an empty lot in Kuching looks like.
 */
const ROUGH = '#6f843c', CONCRETE = '#9f9c95', LATERITE = '#96633f', ASPHALT = '#66686a';
const AREA_TINT: Record<(typeof AREA_KINDS)[number], string> = {
  park: '#5c8c40', grass: '#618c44', wood: '#426b37', sand: '#d8c9a0', pitch: '#5c9643', parking: '#6c6d6e',
  plaza: '#b3b0a8', cemetery: '#6f8c55', residential: '#668641', commercial: '#a29f98', industrial: '#9c9993',
  scrub: '#5a7c3c', school: '#6f8b47', construction: '#a06c48',
};
/** Concrete beside a carriageway, metres each side, by road type (footpath and kerb strip; inferred, not mapped). */
const ROAD_APRON: Partial<Record<RoadType, number>> = { motorway: 1.2, trunk: 2.6, primary: 2.6, secondary: 2.6, tertiary: 2.4, residential: 1.8, service: 0.8 };

/** Paint mapped land-use polygons into a small ground texture for the chunk (yields between layers, V8.2). */
function* groundTexture(data: ChunkData, size: number): Generator<void, THREE.CanvasTexture> {
  // P1: in the chunk worker (src/world/worker) there is no document; an OffscreenCanvas draws the same.
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : (new OffscreenCanvas(size, size) as unknown as HTMLCanvasElement);
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  // MAP-REALISM-03 (?realmap): a chunk with measured land cover is built-up ground under its land use, not rough grass;
  // the vegetation and bare earth come from the land-cover layers below.
  const lc = realMapEnabled() ? decodeLandCover(data.lc) : null;
  g.fillStyle = ROUGH;
  g.fillRect(0, 0, size, size);
  if (lc) landCoverLayer(g, lc, size, builtLayer); // not where the earlier paint is kept (water, hand-built places)
  const s = size / (CHUNK_SIZE * QUANT);
  g.lineJoin = g.lineCap = 'round';
  const trace = (r: number[], close: boolean) => {
    g.moveTo(r[0] * s, r[1] * s);
    for (let i = 2; i < r.length; i += 2) g.lineTo(r[i] * s, r[i + 1] * s);
    if (close) g.closePath();
  };
  // Mapped land use, one path per kind. A half-transparent outline feathers each edge by a texel or two.
  const byKind = new Map<number, AreaData[]>();
  for (const a of data.areas) { const l = byKind.get(a.k); if (l) l.push(a); else byKind.set(a.k, [a]); }
  const paintKind = (k: number, list: AreaData[]) => {
    const kind = AREA_KINDS[k];
    g.fillStyle = g.strokeStyle = (lc && LC_AREA_TINT[kind]) || (AREA_TINT[kind] ?? ROUGH);
    g.beginPath();
    for (const a of list) for (const r of a.r) trace(r, true);
    g.fill('evenodd');
    g.globalAlpha = 0.5; g.lineWidth = 2.5; g.stroke(); g.globalAlpha = 1;
  };
  for (const [k, list] of byKind) {
    if (lc && LC_CRISP.has(AREA_KINDS[k])) continue; // drawn sharp over the land cover below
    paintKind(k, list);
    yield;
  }
  if (lc) {
    // MAP-REALISM-03: measured vegetation (lawn to woodland floor) and bare earth over the land-use paint, as two smooth
    // layers stretched so that node (i, j) lands on chunk-local (8 i, 8 j): the same samples as the neighbours' edge
    // nodes, so the ground is continuous across the border. Small mapped surfaces (car parks, plazas, pitches, sand)
    // are painted crisp on top again.
    landCoverLayer(g, lc, size, vegLayer);
    landCoverLayer(g, lc, size, bareLayer);
    for (const [k, list] of byKind) if (LC_CRISP.has(AREA_KINDS[k])) paintKind(k, list);
    yield;
  }
  // R2 (?canopy): ground under measured canopy is rough grass whatever the land use says (large mapped commercial and
  // residential polygons also cover scrub and woodland, which then stood on bare paving). A soft rim and a fuller
  // centre round each crown; the roads and the building aprons are painted over it.
  if (canopyEnabled() && data.ct) {
    const crowns = decodeCanopy(data.ct), spread = data.cs ?? 1;
    g.fillStyle = lc ? hex(LC_COLOURS.woodland) : ROUGH; // ?realmap: the shaded floor under a crown, not rough grass
    for (const [grow, alpha] of [[1.8, 0.5], [1.15, 0.85]]) {
      g.globalAlpha = alpha;
      g.beginPath();
      for (const t of crowns) {
        const x = t.x * QUANT * s, z = t.z * QUANT * s, r = crownRadius(t.h) * spread * grow * QUANT * s;
        g.moveTo(x + r, z);
        g.arc(x, z, r, 0, Math.PI * 2);
      }
      g.fill();
    }
    g.globalAlpha = 1;
    yield;
  }
  // S3c: the airfield (mown grass, taxiways, runway, aprons) over the land use, under the roads (district/airport.ts).
  paintAirfield(g, data.cx, data.cz, s);
  // Roads: a fringe of red earth, the concrete beside the carriageway, then the carriageway itself (drawn as a mesh
  // near the player; far chunks leave their minor roads out, so there the paint is the road).
  const trueRoads = roadsEnabled();
  const roads = new Map<number, RoadData[]>();
  for (const r of data.roads) {
    if (r.f & 3 || (trueRoads && (r.f & ROAD_DEEP_TUNNEL)) || r.p.length < 4) continue; // bridges and tunnels have no ground beside them
    const wCm = roadWidthCm(r);
    const key = (kampungLane(data, r) ? 1 << 22 : 0) + r.t * 4096 + Math.min(4095, Math.round(wCm / 20)); // (street fix round 3: kampung lanes apart)
    const l = roads.get(key);
    if (l) l.push(r); else roads.set(key, [r]);
  }
  const strokeRoads = (width: (type: RoadType, w: number, kampung: boolean) => number, colour: (type: RoadType) => string, alpha = 1) => {
    g.globalAlpha = alpha;
    for (const list of roads.values()) {
      const type = ROAD_TYPES[list[0].t], w = width(type, roadWidthCm(list[0]) / QUANT, kampungLane(data, list[0]));
      if (w <= 0) continue;
      g.strokeStyle = colour(type); g.lineWidth = w * QUANT * s;
      g.beginPath();
      for (const r of list) trace(r.p, false);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  // (street fix round 3, `kampung`, second try: a kampung lane has no laterite fringe and a narrow concrete edge, about
  // 0.4 m a side, where the town's lanes have their apron; north-kampung-lorong-merdeka-01, -02)
  strokeRoads((t, w, k) => (k ? 0 : ROAD_APRON[t] && ROAD_STYLE[t].major ? w + 2 * ROAD_APRON[t]! + 1.6 : 0), () => LATERITE, 0.45);
  yield;
  strokeRoads((t, w, k) => (k ? w + 0.8 : ROAD_APRON[t] ? w + 2 * ROAD_APRON[t]! : 0), () => CONCRETE);
  yield;
  // (street fix round 4, `verges`: grass from the kerb over the concrete beside a main road outside town, under the carriageways)
  if (genEnabled('verges') && size > 128) paintVerges(g, data, s);
  strokeRoads((t, w) => (ROAD_STYLE[t].group === 0 || t === 'rail' ? 0 : w), (t) => (ROAD_STYLE[t].group >= 2 ? ASPHALT : '#' + ROAD_STYLE[t].color.toString(16).padStart(6, '0')));
  yield;
  // N2-M2 (?roads=1): roundabout central islands and dual-carriageway medians paint green grass over the road apron.
  if (trueRoads && (data.rbi?.length || data.med?.length)) {
    g.fillStyle = g.strokeStyle = AREA_TINT.grass;
    g.beginPath();
    for (const poly of [...(data.rbi ?? []), ...(data.med ?? [])]) {
      for (const r of poly) trace(r, true);
    }
    g.fill('evenodd');
    g.globalAlpha = 0.55; g.lineWidth = 1.6; g.stroke(); g.globalAlpha = 1;
  }
  // Buildings stand on a concrete apron (inferred): houses a narrow one, everything else a wide one, so a dense
  // block is paved from wall to wall and a house in a garden keeps its lawn.
  for (const house of [true, false]) {
    g.fillStyle = g.strokeStyle = CONCRETE;
    g.lineWidth = (house ? 2.4 : 6.4) * QUANT * s;
    g.beginPath();
    for (const b of data.buildings) if ((BUILDING_KINDS[b.k] === 'house' || BUILDING_KINDS[b.k] === 'hut') === house) trace(b.r[0], true);
    g.fill(); g.stroke();
    yield;
  }
  paintWestLawn(g, data.cx, data.cz, QUANT * s);
  if (stationOfChunk(data)) paintDistrict(g, data, size);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Street fix round 4 (`verges`): the grass verges of the main roads (roadside.ts vergeRows), from under the kerb outward. */
function paintVerges(g: CanvasRenderingContext2D, data: ChunkData, s: number): void {
  const k = QUANT * s;
  g.fillStyle = AREA_TINT.grass;
  for (const r of data.roads) {
    const rows = vergeRows(data, r);
    if (!rows) continue;
    const d0 = roadWidthCm(r) / QUANT / 2, d1 = d0 + VERGE_RULE.width;
    for (let i = 1; i < rows.length; i++) for (const sg of [1, -1]) {
      const a = rows[i - 1], b = rows[i];
      if (!(sg > 0 ? a.left && b.left : a.right && b.right)) continue;
      const at = (q: typeof a, d: number): [number, number] => [(q.x - q.dz * sg * d) * k, (q.z + q.dx * sg * d) * k];
      g.beginPath();
      g.moveTo(...at(a, d0)); g.lineTo(...at(b, d0)); g.lineTo(...at(b, d1)); g.lineTo(...at(a, d1));
      g.closePath(); g.fill();
    }
  }
}

const hex = (c: readonly number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** ?realmap with land cover: land-use kinds whose own tint changes (built-up ground instead of green). */
const LC_AREA_TINT: Partial<Record<(typeof AREA_KINDS)[number], string>> = {
  residential: hex(LC_COLOURS.residential), school: hex(LC_COLOURS.built),
};
/** ?realmap with land cover: small exact surfaces painted over the land-cover layers. */
const LC_CRISP = new Set<string>(['parking', 'plaza', 'pitch', 'sand']);

/**
 * One land-cover layer (MAP-REALISM-03): an RGBA image of the 33 x 33 nodes, drawn with bilinear smoothing and half a
 * cell of overhang so that each node's pixel centre sits exactly on its node.
 */
function landCoverLayer(g: CanvasRenderingContext2D, nodes: LandCoverNode[], size: number, layer: (n: LandCoverNode) => [number, number, number, number]): void {
  const src = typeof document !== 'undefined' ? document.createElement('canvas') : (new OffscreenCanvas(LC_NODES, LC_NODES) as unknown as HTMLCanvasElement);
  src.width = src.height = LC_NODES;
  const sg = src.getContext('2d')!;
  const img = sg.createImageData(LC_NODES, LC_NODES);
  for (let k = 0; k < nodes.length; k++) {
    const [r, gg, b, a] = layer(nodes[k]);
    img.data[k * 4] = r; img.data[k * 4 + 1] = gg; img.data[k * 4 + 2] = b; img.data[k * 4 + 3] = Math.round(a * 255);
  }
  sg.putImageData(img, 0, 0);
  const cell = (size * LC_STEP) / CHUNK_SIZE;
  g.save();
  g.imageSmoothingEnabled = true;
  g.drawImage(src, -cell / 2, -cell / 2, cell * LC_NODES, cell * LC_NODES);
  g.restore();
}

/**
 * Ground surfaces of the Main Bazaar district, painted by stroking the mapped river bank and the
 * mapped carriageways: promenade paving along the bank, a planted verge behind it, red-brick
 * footpaths beside the street (the carriageways themselves are drawn over this as road meshes).
 * Surface types follow the reference photographs; exact extents are approximate.
 */
function paintDistrict(g: CanvasRenderingContext2D, data: ChunkData, size: number): void {
  const s = size / CHUNK_SIZE, ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  const stroke = (pts: [number, number][], width: number, colour: string) => {
    g.strokeStyle = colour;
    g.lineWidth = width * s;
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo((x - ox) * s, (z - oz) * s) : g.moveTo((x - ox) * s, (z - oz) * s)));
    g.stroke();
  };
  const rails = (data.rail ?? []).map((r) => { const p: [number, number][] = []; for (let i = 0; i < r.length; i += 2) p.push([ox + r[i] / QUANT, oz + r[i + 1] / QUANT]); return p; });
  const near = (p: [number, number][]) => p.filter(([x, z]) => x > 40 && x < 470 && z > -280 && z < 110);
  for (const r of rails) if (near(r).length > 1) stroke(near(r), 58, '#6f9258');
  // street fix round 3 (courtRiver.ts): the square between the road and the river by the Square Tower is grey stone
  // paving with large squares outlined in light stone (gambier-07), not lawn
  if (crEnabled()) {
    const Q = CR_SQUARE;
    g.save();
    g.beginPath();
    const edge = Q.edge.filter(([x]) => x >= Q.x0 - 15 && x <= Q.x1 + 15);
    edge.forEach(([x, z], i) => (i ? g.lineTo((x - ox) * s, (z - oz) * s) : g.moveTo((x - ox) * s, (z - oz) * s)));
    g.lineTo((edge[edge.length - 1][0] - ox) * s, (Q.far - oz) * s);
    g.lineTo((edge[0][0] - ox) * s, (Q.far - oz) * s);
    g.closePath();
    g.clip();
    g.beginPath();
    g.rect((Q.x0 - ox) * s, (Q.far - oz) * s, (Q.x1 - Q.x0) * s, (oz + CHUNK_SIZE - Q.far) * s);
    g.clip();
    g.fillStyle = Q.stone;
    g.fillRect(0, 0, CHUNK_SIZE * s, CHUNK_SIZE * s);
    // the squares: a grid along the road, each square outlined
    const [dx, dz] = Q.dir, h = Q.side / 2;
    g.strokeStyle = Q.line; g.lineWidth = Q.width * s;
    for (let u = -10; u <= 10; u++) for (let w = -6; w <= 6; w++) {
      const cx = 92 + (u * dx - w * dz) * Q.grid, cz = -190 + (u * dz + w * dx) * Q.grid;
      g.beginPath();
      [[-h, -h], [h, -h], [h, h], [-h, h]].forEach(([a, b], i) => { const x = (cx + a * dx - b * dz - ox) * s, z = (cz + a * dz + b * dx - oz) * s; if (i) g.lineTo(x, z); else g.moveTo(x, z); });
      g.closePath(); g.stroke();
    }
    g.restore();
  }
  for (const r of rails) if (near(r).length > 1) stroke(near(r), 21, '#a9a194');
  stroke(MB_NORTH, 5.4 + 6.2, '#a39c8f');
  stroke(MB_LINE, 5.4 + 5.6, '#a39c8f');
  g.restore();
}

/** Terrain mesh for a chunk. Vertex heights come from the global height grid. */
/** The chunk's ground mesh. A generator (V8.2): yields after the geometry and while painting its texture. */
export function* buildTerrain(data: ChunkData, ctx: BuildContext): Generator<void, THREE.Mesh> {
  const ox = data.cx * CHUNK_SIZE, oz = data.cz * CHUNK_SIZE;
  let xz: number[];
  let index: number[];
  if (data.terrain) {
    xz = data.terrain.p.map((v) => v / QUANT);
    index = data.terrain.i;
  } else {
    const n = CHUNK_SIZE / CELL;
    xz = [];
    index = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) xz.push(i * CELL, j * CELL);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, c = d + 1;
        index.push(a, d, c, a, c, b);
      }
  }
  const count = xz.length / 2;
  const pos = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = xz[i * 2], z = xz[i * 2 + 1];
    pos[i * 3] = x;
    pos[i * 3 + 1] = ctx.height.sample(ox + x, oz + z);
    pos[i * 3 + 2] = z;
    uv[i * 2] = x / CHUNK_SIZE;
    uv[i * 2 + 1] = z / CHUNK_SIZE;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  yield;
  const mat = ctx.mats.terrain(yield* groundTexture(data, ctx.detail === 'high' ? ctx.quality.groundTex : 128));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.userData.ownMaterial = true;
  return mesh;
}
