import { VERSES } from './streetVerse.ts';

const lights = ['rain','dusk','night','day'] as const;
type Light = typeof lights[number];
const labels: Record<Light,string> = { rain:'In the rain', dusk:'In the evening light', night:'After dark', day:'In daylight' };
export const lightAt = (hour:number,rain:number): Light =>
  rain >= .25 ? 'rain' : hour >= 17 && hour < 19 ? 'dusk' : hour < 6 || hour >= 19 ? 'night' : 'day';

export function collectStudy(photos:string[], place:string, light:Light, choice:number) {
  if (!Object.hasOwn(VERSES,place) || !lights.includes(light) || (choice!==0 && choice!==1)) return { added:false, first:false };
  const key = ['study',place,light,choice].join(':');
  if (photos.includes(key)) return { added:false, first:false };
  const first = !photos.some(k => k.startsWith('study:'+place+':'));
  photos.push(key);
  return { added:true, first };
}

export function studies(photos:string[]) {
  return photos.flatMap(key => {
    const [tag,place,light,choice,...rest] = key.split(':');
    if (tag !== 'study' || rest.length || !Object.hasOwn(VERSES,place) ||
        !lights.includes(light as Light) || !['0','1'].includes(choice)) return [];
    return [{key,place,caption:labels[light as Light]+' · '+VERSES[place][Number(choice)]}];
  });
}
