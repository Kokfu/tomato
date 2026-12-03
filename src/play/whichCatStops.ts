import { CAR_START } from '../vehicle/VehiclePhysics.ts';
import { GREAT_CAT } from '../world/district/padungan.ts';

interface Point { x: number; z: number }
// Public stopping edges tested with the directed road graph. The nearest edge on
// the other side of the Great Cat island has no return route to Main Bazaar.
const gateRoad = { x: 1593.94, z: 548.70 };
const riverRoad = { x: 152.42, z: -123.97 };

export function whichCatStop(id: string, driving: boolean, spawn: Point): Point | null {
  switch (id) {
    case 'envelope': return CAR_START;
    case 'meeting': return driving ? gateRoad : GREAT_CAT;
    case 'home': return driving ? riverRoad : spawn;
    default: return null;
  }
}

