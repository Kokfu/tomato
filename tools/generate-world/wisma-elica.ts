import type { Place } from '../../src/world/places/types.ts';

// The former Century is now a mixed-use building, not exclusively its hotel tenant.
// Care Collective (the other wing): https://carecollective.my/
// Opening, 28 July 2026: https://www.theborneopost.com/2026/07/28/wisma-elica-officially-opens-marking-new-chapter-for-kuching-landmark/
// Hotel, 23 June 2026: https://www.ihgplc.com/en/news-and-media/news-releases/2026/selamat-datang-from-kuching-ihg-debuts-voco-hotels-in-malaysia
const way = 234063601;
const oldName = 'Century Kuching Hotel';

export function packedBuildingName(b: { s: number; id: number; name?: string }): string | undefined {
  return b.s === 0 && b.id === way && b.name === oldName ? 'Wisma Elica' : b.name;
}

// Guard the alias as well as the ID. A permanent ID-only removal could hide a
// refreshed OSM record after it supersedes the Overture voco POI during dedup.
export function removeFormerHotel(places: Map<string, Place>): boolean {
  const id = 'osm:way/' + way;
  const p = places.get(id);
  return p?.name === oldName && p.cat === 'hotel' && places.delete(id);
}
