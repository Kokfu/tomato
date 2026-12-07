import { setTrees, treeKit } from '../../../src/world/trees.ts';
import { setLeaves, drawLeafAtlas, nextLevel } from '../../../src/world/leaves.ts';
import { TREE, treeTriangles } from '../../../src/world/VegetationBuilder.ts';
setTrees(true); setLeaves(true);
const k = treeKit();
const t = (g: any) => g.index.count / 3;
console.log({ crown: t(k.crown), tall: t(k.crownTall), rain: t(k.rainCrown), rainT: treeTriangles(TREE.rain), roundT: treeTriangles(TREE.small), tallT: treeTriangles(TREE.small, true) });
const l = drawLeafAtlas(256);
const cov = (a: Float32Array) => a.filter((x) => x >= 0.5).length / a.length;
let lv = l; const c0 = cov(l.a); const out = [c0];
while (lv.w > 1) { lv = nextLevel(lv, c0); out.push(cov(lv.a)); }
console.log(out.map((x) => x.toFixed(3)).join(' '));
// per cell coverage
for (const [cx, cy] of [[0,0],[1,0],[0,1],[1,1]]) { let n = 0; for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (l.a[(cy*128+y)*256 + cx*128 + x] >= 0.5) n++; console.log(cx, cy, (n / 16384).toFixed(3)); }
