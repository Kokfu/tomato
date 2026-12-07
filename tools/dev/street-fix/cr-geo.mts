// Street fix round 3, the river road by the Courthouse: world metres of the reference points (lat lon pairs on argv).
import { geoToWorld } from '../../../src/world/GeoProjection.ts';
const a = process.argv.slice(2).map(Number);
for (let i = 0; i < a.length; i += 2) { const p = geoToWorld(a[i], a[i + 1]) as any; console.log(a[i], a[i + 1], '->', JSON.stringify(p)); }
