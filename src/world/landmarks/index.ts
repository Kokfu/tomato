import type { LandmarkManager } from '../LandmarkManager.ts';
import { buildDarulHanaBridge, DARUL_HANA_WAYS } from './darulHanaBridge.ts';
import { buildDun, DUN_BUILDING } from './dun.ts';
import { buildFortMargherita, FORT_MARGHERITA_BUILDING } from './fortMargherita.ts';
import { buildAstana, ASTANA_BUILDING } from './astana.ts';
import { buildTuaPekKong, TUA_PEK_KONG_BUILDING } from './tuaPekKong.ts';
import { buildBorneoCulturesMuseum, BORNEO_CULTURES_MUSEUM_BUILDING } from './borneoCulturesMuseum.ts';
import { buildSquareTower, SQUARE_TOWER_BUILDING } from './squareTower.ts';
import { buildOldCourthouse, OLD_COURTHOUSE_BUILDING } from './oldCourthouse.ts';
import { buildFloatingMosque, FLOATING_MOSQUE_BUILDING } from './floatingMosque.ts';
import { buildCatColumn, buildPaifang } from './padungan.ts';
import { buildCityMosque, CITY_MOSQUE_BUILDING } from './cityMosque.ts';
import { CAT_COLUMN, PAIFANG_ID } from '../district/padungan.ts';
import { m5Enabled } from '../district/m5.ts';
import { iconsEnabled } from '../icons/iconsFlag.ts';
import { CROC_KEY } from '../icons/places.ts';
import { buildCrocodiles } from './crocodiles.ts';
import { placesEnabled } from '../district/places3.ts';
import { buildSatokMarket } from './satokMarket.ts';
import { buildTheSpring } from './theSpring.ts';
import { SATOK_CHUNKS, SATOK_HALL_IDS } from '../district/satok.ts';
import { SPRING_ID } from '../district/theSpring.ts';
import { SPRING_PARK_CHUNKS, VIVACITY_ID, mallsEnabled } from '../district/malls.ts';
import { buildMallCarParks } from './mallCarParks.ts';
import { buildVivacity } from './vivacity.ts';
import { EDGE_IDS, SARADISE_IDS, SARADISE_PARK_CHUNKS, saradiseEnabled } from '../district/saradise.ts';
import { buildSaradise } from './saradise.ts';
import { buildSaradiseParking } from './saradiseParking.ts';
import { AIRPORT_PARK_CHUNKS, airfieldChunks, airportEnabled } from '../district/airport.ts';
import { TERMINAL_IDS, TOWER } from '../district/airportData.ts';
import { KALI, tmEnabled } from '../district/temples.ts';
import { buildKaliamman } from './kaliamman.ts';
import { JET_BRIDGE_IDS, buildAirfield, buildAirportPark, buildJetBridges, buildTerminal, buildTower } from './airport.ts';

/**
 * Register custom landmark models (overrides for generic generated buildings).
 * Called once at start-up, before any chunk is built. Every model is an original procedural
 * APPROXIMATION fitted to mapped OpenStreetMap geometry (footprint or bridge ways); nothing is
 * positioned by hard-coded coordinates. See docs/LANDMARKS.md.
 */
export function registerLandmarks(manager: LandmarkManager): void {
  manager.register({ buildingIds: [], roadIds: DARUL_HANA_WAYS, landmarkId: 'darul-hana', build: buildDarulHanaBridge });
  manager.register({ buildingIds: [DUN_BUILDING], landmarkId: 'dun', build: buildDun });
  manager.register({ buildingIds: [FORT_MARGHERITA_BUILDING], landmarkId: 'fort-margherita', build: buildFortMargherita });
  manager.register({ buildingIds: [ASTANA_BUILDING], landmarkId: 'astana', build: buildAstana });
  manager.register({ buildingIds: [TUA_PEK_KONG_BUILDING], landmarkId: 'tua-pek-kong', build: buildTuaPekKong });
  manager.register({ buildingIds: [BORNEO_CULTURES_MUSEUM_BUILDING], landmarkId: 'borneo-cultures-museum', build: buildBorneoCulturesMuseum });
  manager.register({ buildingIds: [SQUARE_TOWER_BUILDING], landmarkId: 'square-tower', build: buildSquareTower });
  manager.register({ buildingIds: [OLD_COURTHOUSE_BUILDING], landmarkId: 'old-courthouse', build: buildOldCourthouse });
  manager.register({ buildingIds: [FLOATING_MOSQUE_BUILDING], landmarkId: 'floating-mosque', build: buildFloatingMosque });
  // N1-M5 hero places 5 and 6: registered only with the flag on, so that `?m5=0` keeps the generic buildings.
  if (m5Enabled()) {
    manager.register({ buildingIds: [], chunks: [CAT_COLUMN.key], landmarkId: 'cat-statue', build: buildCatColumn });
    manager.register({ buildingIds: [PAIFANG_ID], build: buildPaifang });
    manager.register({ buildingIds: [CITY_MOSQUE_BUILDING], landmarkId: 'kuching-mosque', build: buildCityMosque });
  }
  // Icons Q1: the riverside steps and the two crocodiles by the Darul Hana Bridge (not mapped), with `?icons=0` left out.
  if (iconsEnabled()) manager.register({ buildingIds: [], chunks: [CROC_KEY], build: buildCrocodiles });
  // N3-M2 the weakest places: Medan Niaga Satok's halls and weekend market, The Spring's frontage (`?places=0` = night 2).
  if (placesEnabled()) {
    manager.register({ buildingIds: SATOK_HALL_IDS, chunks: SATOK_CHUNKS, landmarkId: 'satok-market', build: buildSatokMarket });
    manager.register({ buildingIds: [SPRING_ID], landmarkId: 'the-spring', build: buildTheSpring });
  }
  // S3a: The Spring's car parks and Vivacity Megamall (`?malls=0` = S2).
  if (mallsEnabled()) {
    manager.register({ buildingIds: [], chunks: SPRING_PARK_CHUNKS, build: buildMallCarParks });
    manager.register({ buildingIds: [VIVACITY_ID], build: buildVivacity });
  }
  // S3b: Saradise's four shop-office blocks and their car parks (`?saradise=0` = S2).
  if (saradiseEnabled()) {
    manager.register({ buildingIds: [...SARADISE_IDS, ...EDGE_IDS], build: buildSaradise });
    manager.register({ buildingIds: [], chunks: SARADISE_PARK_CHUNKS, build: buildSaradiseParking });
  }
  // Street fix round 2, place 14: the Kaliamman temple on Jalan Ban Hock (`?tmfix=0` keeps the generic hall).
  if (tmEnabled()) manager.register({ buildingIds: [KALI.way], build: buildKaliamman });
  // S3c: Kuching International Airport (?airport=0 = S2): the airfield's paint, fence and airliners by chunk, the
  // terminal and the tower over their mapped outlines, glazed tunnels on the mapped jet bridges, the car park's bays.
  if (airportEnabled()) {
    manager.register({ buildingIds: [], chunks: airfieldChunks(), build: buildAirfield });
    manager.register({ buildingIds: [TERMINAL_IDS.landside, TERMINAL_IDS.airside], build: buildTerminal });
    manager.register({ buildingIds: [TOWER.id], build: buildTower });
    manager.register({ buildingIds: [], roadIds: JET_BRIDGE_IDS, build: buildJetBridges });
    manager.register({ buildingIds: [], chunks: AIRPORT_PARK_CHUNKS, build: buildAirportPark });
  }
}
