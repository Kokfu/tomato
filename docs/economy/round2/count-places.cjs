// IDEAS_ROUND2.md place counts. Usage: node docs/economy/round2/count-places.cjs <data-src folder of the S2 worktree>
// OSM: kuching.json + pois.json + street.json, de-duplicated by element id; Overture: places.geojsonl, taxonomy.primary.
// Box 1.476-1.584 N, 110.315-110.380 E; "old" = north of 1.535 N (the plan's section 2 box), "south" = the S2 addition.
const fs = require('fs'), path = require('path');
const D = process.argv[2];
const seen = new Map();
for (const f of ['osm/kuching.json', 'osm/pois.json', 'osm/street.json']) {
  const p = path.join(D, f); if (!fs.existsSync(p)) continue;
  for (const x of JSON.parse(fs.readFileSync(p, 'utf8')).elements) {
    if (!x.tags) continue;
    const k = x.type + '/' + x.id;
    let lat = x.lat ?? x.center?.lat, lon = x.lon ?? x.center?.lon;
    if (lat == null && x.bounds) { lat = (x.bounds.minlat + x.bounds.maxlat) / 2; lon = (x.bounds.minlon + x.bounds.maxlon) / 2; }
    if (lat == null && x.geometry) { lat = x.geometry.reduce((a, g) => a + g.lat, 0) / x.geometry.length; lon = x.geometry.reduce((a, g) => a + g.lon, 0) / x.geometry.length; }
    if (lat == null) continue;
    const prev = seen.get(k); seen.set(k, { ...(prev || {}), ...x, lat, lon, tags: { ...(prev?.tags || {}), ...x.tags } });
  }
}
const els = [...seen.values()].filter((x) => x.lat >= 1.476 && x.lat <= 1.584 && x.lon >= 110.315 && x.lon <= 110.38);
const Q = [
  ['amenity', 'bus_station'], ['highway', 'bus_stop'], ['public_transport', 'platform'], ['amenity', 'taxi'], ['aeroway', 'terminal'], ['aeroway', 'gate'],
  ['shop', 'mall'], ['shop', 'department_store'], ['shop', 'supermarket'], ['shop', 'convenience'], ['amenity', 'marketplace'], ['amenity', 'food_court'],
  ['amenity', 'restaurant'], ['amenity', 'cafe'], ['amenity', 'fast_food'], ['amenity', 'fuel'], ['tourism', 'hotel'], ['tourism', 'guest_house'],
  ['amenity', 'hospital'], ['amenity', 'clinic'], ['amenity', 'pharmacy'], ['amenity', 'school'], ['amenity', 'university'], ['amenity', 'college'], ['amenity', 'kindergarten'],
  ['amenity', 'place_of_worship'], ['amenity', 'ferry_terminal'], ['shop', 'laundry'], ['shop', 'dry_cleaning'], ['amenity', 'car_wash'], ['amenity', 'parking'],
  ['shop', 'florist'], ['shop', 'bakery'], ['shop', 'greengrocer'], ['shop', 'seafood'], ['shop', 'butcher'], ['leisure', 'park'], ['leisure', 'stadium'], ['leisure', 'sports_centre'],
  ['amenity', 'car_rental'], ['amenity', 'community_centre'], ['amenity', 'events_venue'], ['amenity', 'conference_centre'], ['amenity', 'exhibition_centre'], ['amenity', 'cinema'],
  ['building', 'apartments'], ['building', 'terrace'], ['building', 'house'], ['building', 'residential'], ['tourism', 'attraction'], ['tourism', 'viewpoint'], ['tourism', 'artwork'], ['tourism', 'museum'],
  ['amenity', 'post_office'], ['amenity', 'veterinary'], ['shop', 'pet'], ['leisure', 'fitness_centre'], ['amenity', 'townhall'], ['office', 'government'], ['amenity', 'bank'],
  ['shop', 'car_repair'], ['shop', 'hardware'], ['amenity', 'courthouse'], ['amenity', 'library'], ['amenity', 'bus_station'], ['shop', 'hairdresser'], ['leisure', 'golf_course'],
  ['amenity', 'motorcycle_parking'], ['shop', 'books'], ['shop', 'stationery'], ['shop', 'electronics'], ['shop', 'mobile_phone'], ['office', '*'], ['shop', 'gift'], ['shop', 'variety_store'],
  ['landuse', 'residential'], ['landuse', 'retail'], ['landuse', 'commercial'], ['landuse', 'industrial'], ['amenity', 'arts_centre'], ['amenity', 'theatre'], ['amenity', 'nightclub'], ['amenity', 'bar'],
  ['highway', 'footway'], ['highway', 'pedestrian'], ['highway', 'steps'], ['highway', 'cycleway'], ['highway', 'service'], ['service', 'alley'], ['service', 'drive-through'], ['amenity', 'drinking_water'],
  ['tourism', 'information'], ['amenity', 'ice_cream'], ['amenity', 'atm'], ['shop', 'beverages'], ['shop', 'alcohol'], ['amenity', 'police'], ['amenity', 'fire_station'],
];
const out = [];
for (const [k, v] of Q) {
  const m = els.filter((x) => v === '*' ? x.tags[k] != null : x.tags[k] === v);
  const named = m.filter((x) => x.tags.name).length;
  const south = m.filter((x) => x.lat < 1.535).length;
  if (m.length) out.push(`${k}=${v}\t${m.length}\told ${m.length - south}\tsouth ${south}\tnamed ${named}`);
}
console.log(out.join('\n'));
const nm = (k, v) => els.filter((x) => x.tags[k] === v && x.tags.name).map((x) => `${x.tags.name} (${x.lat.toFixed(4)},${x.lon.toFixed(4)})`);
for (const [k, v] of [['amenity', 'bus_station'], ['shop', 'mall'], ['amenity', 'marketplace'], ['amenity', 'food_court'], ['amenity', 'ferry_terminal'], ['amenity', 'hospital'], ['amenity', 'university'], ['amenity', 'college'], ['leisure', 'stadium'], ['amenity', 'events_venue'], ['amenity', 'conference_centre'], ['amenity', 'exhibition_centre'], ['amenity', 'cinema'], ['amenity', 'taxi'], ['aeroway', 'terminal'], ['leisure', 'golf_course'], ['amenity', 'car_rental']])
  console.log(`\n# ${k}=${v}: ` + nm(k, v).join('; '));
// named residential (taman)
const tam = els.filter((x) => x.tags.landuse === 'residential' && x.tags.name);
console.log(`\n# named landuse=residential: ${tam.length} (south ${tam.filter((x) => x.lat < 1.535).length})`);
// bus routes
const rel = els.filter((x) => x.type === 'relation');
console.log('relations', rel.length, rel.map((r) => `${r.tags.type}:${r.tags.route || ''}:${r.tags.name || ''}`).slice(0, 25).join(' | '));

// Overture places by taxonomy.primary
const OV = ['night_market', 'bus_station', 'airport_terminal', 'airline', 'car_rental_service', 'coffee_shop', 'shopping_mall', 'hotel', 'laundromat',
  'event_photography_service', 'wedding_planning', 'party_and_event_planning', 'farmers_market', 'shipping_center', 'freight_and_cargo_service',
  'food_delivery_service', 'tour_operator', 'lottery_vendor', 'car_wash', 'auto_detailing', 'gas_station', 'school', 'college_university'];
const oc = {}, on = {};
for (const l of fs.readFileSync(path.join(D, 'overture/places.geojsonl'), 'utf8').split('\n')) {
  if (!l) continue;
  const f = JSON.parse(l), [lon, lat] = f.geometry.coordinates;
  if (lat < 1.476 || lat > 1.584 || lon < 110.315 || lon > 110.38) continue;
  const k = f.properties.taxonomy?.primary; if (!OV.includes(k)) continue;
  oc[k] = oc[k] || [0, 0]; oc[k][lat < 1.535 ? 1 : 0]++;
  if (['night_market', 'bus_station', 'airport_terminal'].includes(k)) (on[k] = on[k] || []).push(`${f.properties.names?.primary} (${lat.toFixed(4)},${lon.toFixed(4)})`);
}
console.log('\n# Overture');
for (const k of OV) if (oc[k]) console.log(`${k}\t${oc[k][0] + oc[k][1]}\told ${oc[k][0]}\tsouth ${oc[k][1]}`);
for (const k in on) console.log(`# ${k}: ${on[k].join('; ')}`);
