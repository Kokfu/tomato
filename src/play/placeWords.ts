// N3-M1 (flag `jobpeople`): what a job calls a place, by its mapped category ("a bakery", "a guesthouse") instead of one
// word for a whole group, and by its name where OpenStreetMap maps a place to eat or a shop. Never an invented name.
//
// jobs.json keeps only [x, z, group], and a saved job must stay as it is, so the words are looked up when a job is shown:
// from the place files the map uses (places/<cx>_<cz>.json), matched as build-jobs.ts made the site (the group and the
// rounded position). They are kept beside the sites, never in them. Not found or not loaded: the group's own word.
import { CHUNK_SIZE } from '../world/config.ts';
import { groupOf } from './sites.ts';
import type { Site } from './sites.ts';

export interface PlaceWord { word: string; name?: string }
export interface MappedPlace { name?: string; cat?: string; x: number; z: number; v?: number; src?: string }

const WORD: Record<string, string> = {
  restaurant: 'a restaurant', cafe: 'a cafe', coffee_shop: 'a coffee shop', fast_food: 'a fast food shop', food_court: 'a food court', bakery: 'a bakery', ice_cream: 'an ice cream shop', dessert_shop: 'a dessert shop', bubble_tea: 'a bubble tea shop', tea_room: 'a tea room',
  casual_eatery: 'a place to eat', eatery: 'a place to eat', food_and_drink: 'a place to eat',
  hotel: 'a hotel', lodging: 'a place to stay', guest_house: 'a guesthouse', hostel: 'a hostel', motel: 'a motel', resort: 'a resort', inn: 'an inn', bed_and_breakfast: 'a guesthouse',
  hospital: 'a hospital', clinic: 'a clinic', doctors: "a doctor's clinic", dentist: 'a dentist', pharmacy: 'a pharmacy', medical_center: 'a medical centre',
  government_office: 'a government office', office: 'an office', bank: 'a bank', post_office: 'a post office', townhall: 'the town hall', police: 'a police station', courthouse: 'a courthouse', embassy: 'a consulate',
  school: 'a school', college: 'a college', university: 'a university', preschool: 'a preschool', kindergarten: 'a kindergarten', library: 'a library',
  convenience: 'a convenience store', supermarket: 'a supermarket', mall: 'a shopping mall', shopping_mall: 'a shopping mall', shopping_center: 'a shopping centre', department_store: 'a department store', marketplace: 'a market', fashion_and_apparel_store: 'a clothes shop', clothing_store: 'a clothes shop', electronics_store: 'an electronics shop', food_and_beverage_store: 'a food shop', grocery_store: 'a grocery shop', hardware_home_and_garden_store: 'a hardware and home shop', books: 'a bookshop',
  muslim_place_of_worship: 'a mosque', mosque: 'a mosque', christian_place_of_worship: 'a church', church: 'a church', buddhist_place_of_worship: 'a temple', hindu_place_of_worship: 'a temple', temple: 'a temple',
  park: 'a park', historic_site: 'a historic site', museum: 'a museum', garden: 'a garden', viewpoint: 'a viewpoint', playground: 'a playground', stadium: 'a stadium', sports_centre: 'a sports centre',
};
/** The longest name shown (characters): the phone's job card has two short lines for a place. */
const NAME_MAX = 24;
/** A place is filed under the chunk of its building's middle: up to this far from the place (m; 146 at most in the data). */
const FILED = 150;

/** The word and, for a mapped place to eat or a shop, the name. Null for a category that says no more than its group. */
export function wordOf(p: MappedPlace): PlaceWord | null {
  const group = groupOf(p.cat), name = p.name?.trim() ?? '';
  if (!group) return null;
  // (a kopitiam is mapped as a cafe, a restaurant or a coffee shop: it is called one only when its own name says so)
  const word = group === 'food' && /kopitiam|kedai kopi/i.test(name) ? 'a kopitiam' : WORD[p.cat!];
  // (mapped in OpenStreetMap: not only listed by Overture, and not a correction typed in this browser)
  const named = (group === 'food' || group === 'shop') && p.src === 'osm' && p.v === 1 && name.length > 1 && name.length <= NAME_MAX;
  return word || named ? { word: word ?? '', ...(named ? { name } : {}) } : null;
}

const keyOf = (group: string, x: number, z: number): string => `${group}|${x}|${z}`;

export class PlaceWords {
  private words = new Map<string, PlaceWord>();
  private files = new Map<string, Promise<void>>();
  private get: (chunk: string) => Promise<readonly MappedPlace[]>;

  /** `get` gives the places filed under one chunk (none: an empty list). */
  constructor(get: (chunk: string) => Promise<readonly MappedPlace[]>) { this.get = get; }

  private file(chunk: string): Promise<void> {
    let f = this.files.get(chunk);
    if (!f) {
      f = this.get(chunk).then((places) => {
        // (as build-jobs.ts: the first place of a group at a position is the one the job goes to)
        const seen = new Set<string>();
        for (const p of places) {
          const group = groupOf(p.cat);
          if (!group) continue;
          const key = keyOf(group, Math.round(p.x), Math.round(p.z));
          if (seen.has(key) || this.words.has(key)) continue;
          seen.add(key);
          const w = wordOf(p);
          if (w) this.words.set(key, w);
        }
      });
      this.files.set(chunk, f);
      // (a failed fetch is asked again with the next job)
      f.catch(() => this.files.delete(chunk));
    }
    return f;
  }

  /** Load the words of these places (never fails: a place without them keeps its group's word). */
  async load(sites: readonly Site[]): Promise<void> {
    const want = new Set<string>();
    for (const s of sites) {
      if (!groupOf_(s)) continue;
      for (const dx of [-FILED, 0, FILED]) for (const dz of [-FILED, 0, FILED]) want.add(`${Math.floor((s.x + dx) / CHUNK_SIZE)}_${Math.floor((s.z + dz) / CHUNK_SIZE)}`);
    }
    await Promise.all([...want].map((k) => this.file(k).catch(() => undefined)));
  }

  of(s: Site): PlaceWord | null { return this.words.get(keyOf(s.group, s.x, s.z)) ?? null; }
}

/** The places of jobs.json (not landmarks, freight yards or suppliers, which have words of their own). */
const groupOf_ = (s: Site): boolean => ['food', 'stay', 'care', 'office', 'school', 'shop', 'worship', 'sight'].includes(s.group);
