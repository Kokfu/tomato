// Street fix round 2, place 10: the Padang's rain trees chunk by chunk (district/padang.ts).
// node tools/dev/street-fix/pm-trees-probe.mts
import * as fs from 'node:fs';
import { decodeCanopy } from '../../../src/world/canopy.ts';
import { PADANG, inPadang, padangRainTrees } from '../../../src/world/district/padang.ts';
let total = 0, gone = 0, stay = 0;
for (let cx = Math.floor(PADANG.x0 / 256); cx <= Math.floor(PADANG.x1 / 256); cx++) for (let cz = Math.floor(PADANG.z0 / 256); cz <= Math.floor(PADANG.z1 / 256); cz++) {
  const d = JSON.parse(fs.readFileSync(`public/data/kuching/chunks/${cx}_${cz}.json`, 'utf8')), all = d.ct ? decodeCanopy(d.ct) : [];
  const { trees, taken } = padangRainTrees(all, cx, cz), inside = all.filter((t) => inPadang(cx * 256 + t.x, cz * 256 + t.z)).length;
  total += trees.length; gone += taken.filter(Boolean).length; stay += inside - taken.filter(Boolean).length;
  console.log(`chunk ${cx}_${cz}: ${all.length} tops stored, ${inside} in the Padang box, ${trees.length} rain trees, ${taken.filter(Boolean).length} tops taken in`);
  for (const t of trees) console.log(`   ${(cx * 256 + t.x).toFixed(0)}, ${(cz * 256 + t.z).toFixed(0)}  h ${t.h}  r ${t.r.toFixed(1)}`);
}
console.log(`total ${total} rain trees for ${gone} tops; ${stay} lower tops stay as they were`);
