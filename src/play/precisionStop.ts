import { CHINA } from '../v5/geo.ts';

interface Car { x: number; z: number; heading: number; speed: number }
export interface StopRun { mark: number; maxSpeed: number; still: number; crashes: number }
export function beginStop(car: Car, crashes: number): StopRun | null {
  const [along, side] = CHINA.toStreet(car.x,car.z);
  if (along < -4 || along > CHINA.len+8 || Math.abs(side)>4 || Math.abs(car.speed)>.5) return null;
  return { mark: along > 45 ? 25 : 65, maxSpeed: 0, still: 0, crashes };
}
export function scoreStop(run: StopRun, car: Car, crashes: number, dt: number) {
  const [along, side] = CHINA.toStreet(car.x,car.z);
  const error = Math.hypot(along-run.mark,side);
  run.maxSpeed = Math.max(run.maxSpeed,Math.abs(car.speed));
  run.still = error <= 7 && Math.abs(car.speed) <= .35 ? run.still+dt : 0;
  if (run.still < 1) return null;
  const alignment = Math.abs(Math.sin(car.heading)*CHINA.dx+Math.cos(car.heading)*CHINA.dz);
  const accuracy = Math.max(0,60-Math.round(error*8));
  const straight = Math.round(20*Math.max(0,1-Math.acos(Math.min(1,alignment))/(Math.PI/3)));
  const control = Math.max(0,20-Math.ceil(Math.max(0,run.maxSpeed*3.6-25))-10*(crashes-run.crashes));
  return { total: accuracy+straight+control, accuracy, straight, control };
}
