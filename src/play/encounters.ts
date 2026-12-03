/** The player can talk or hand something over only at a stopped, reachable passport anchor. */
interface Offer {
  id: string; title: string; voice: string; origin: string; rain?: boolean;
  after?: string;
  /** A story: told once. `done` (saved) records it; the other requests come round again after their cooldown. */
  once?: boolean;
  ending?: string;
  questions?: Record<string,{ prompt:string; answer:string; other:string; hint:string }>;
  eveningAfter?: string; study?: string;
  routes: { id: string; label: string; stops: string[]; pay: number; retry?: string }[];
}
export const encounters: Offer[] = [
  { id:'guide', title:'River Thread Walks · a visitor’s first sketch', origin:'waterfront', once:true,
    voice:'“I’m Mira. I have room for one sketch before lunch. Should I draw a street facing the river or go looking for the old shophouses?”',
    routes:[
      {id:'river',label:'Show Mira the street facing the river',stops:['bazaar'],pay:8},
      {id:'joinery',label:'Lead a shophouse sketch walk',stops:['carpenter'],pay:10}],
    questions:{
      bazaar:{prompt:'Mira turns her sketchbook sideways. What belongs opposite the shophouses?',answer:'The river promenade',other:'The Padungan gate',hint:'Look across from Main Bazaar towards the water.'},
      carpenter:{prompt:'Which outline should Mira repeat down the street?',answer:'The narrow shophouse fronts',other:'A row of river jetties',hint:'Look up at the repeating upper-storey fronts.'}},
    ending:'Mira folds the sketch. “Five stars. Now I could find my way back.”' },

  { id:'proof',title:'Second Impression · the missing half',origin:'bazaar',after:'guide',once:true,
    voice:'Inez holds up half of Mira’s sketch. “The other half went out as wrapping paper. The faint lines look like shutters, or ripples. Which trail shall we follow?”',
    routes:[
      {id:'shutters',label:'Follow the shutter marks to Carpenter Street',stops:['carpenter','waterfront'],pay:14},
      {id:'ripples',label:'Ask about the rippled wrapping on the promenade',stops:['waterfront','carpenter'],pay:14}],
    questions:{
      carpenter:{prompt:'A scrap on the counter has rows of little rectangles. Which edge joins the picture?',answer:'Line up the shutters',other:'Match the waves',hint:'The rectangles follow the shophouse windows.'},
      waterfront:{prompt:'Mira holds a scrap upside down. Which marks continue the river?',answer:'Join the ripples',other:'Join the roof tiles',hint:'Turn the scrap until the waves meet.'}},
    ending:'Mira turns the joined scraps over. Inez had drawn the river on one side and the street on the other. “Two fronts. No missing half!” She signs your proof.' },
  { id: 'visitor', title: 'A visitor unfolds a map', origin: 'waterfront',
    voice: '“My friend said one big white cat with a gate behind it. What should I put on my map?”',
    routes: [
      { id: 'column', label: 'The Cat Column at the junction', stops: [], pay: 0, retry: '“The photo only has one cat. Is there another one?”' },
      { id: 'gate', label: 'The Great Cat at the east end of Jalan Padungan', stops: [], pay: 3 },
    ] },
  { id: 'rain', title: 'Keep the sketchbook dry', origin: 'waterfront', rain: true,
    voice: '“Rain! My friend is waiting at Main Bazaar. Could you take this wrapped sketchbook to the shophouses?”',
    routes: [{ id: 'carry', label: 'Carry the wrapped sketchbook', stops: ['bazaar'], pay: 5 }] },
  { id: 'fritters', title: 'The last fritters', origin: 'bazaar',
    voice: '“Two bags left. Take one down to the promenade, or take both and call at Carpenter Street first.”',
    routes: [
      { id: 'one', label: 'One bag to the Waterfront', stops: ['waterfront'], pay: 4 },
      { id: 'both', label: 'Both bags via Carpenter Street', stops: ['carpenter','waterfront'], pay: 9 },
    ] },
  { id:'second-look', title:'A familiar face at dusk', origin:'waterfront', eveningAfter:'visitor', study:'bazaar',
    voice:'“I found the white cat! Before I leave, could you choose a line for my picture of Main Bazaar? Meet me there.”',
    routes:[{ id:'commission', label:'Make a Main Bazaar observation', stops:['bazaar'], pay:7 }] },
];

/**
 * The two replies to a street question, in the order shown. The order is fixed for one question of one request (a redraw
 * never moves the buttons), and the right reply is not always on the same side. The ids do not depend on the order.
 */
export function questionActions(id: string, stop: string, step: number, q: { answer: string; other: string }): { id: string; label: string }[] {
  let h = 2166136261;
  for (const c of id+':'+stop+':'+step) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const wrong = { id: 'retry-'+step, label: q.other }, right = { id: 'deliver-'+step, label: q.answer };
  // (bit 3 of this hash puts the right reply on different sides within each of today's requests)
  return (h >>> 3) & 1 ? [right, wrong] : [wrong, right];
}

export interface Encounters {
  active: { id: string; route: string; step: number } | null;
  done: Record<string, number>;
  cooldown: Record<string, number>;
}
export function readEncounters(raw?: unknown): Encounters {
  const s = raw as Partial<Encounters> | undefined;
  const out: Encounters = { active: null, done: {}, cooldown: {} };
  for (const e of encounters) {
    for (const key of ['done','cooldown'] as const) {
      const n = s?.[key]?.[e.id];
      if (typeof n === 'number' && Number.isSafeInteger(n) && n > 0) out[key][e.id] = n;
    }
    const a = s?.active;
    if (a?.id !== e.id || !Number.isInteger(a.step) || a.step < 0) continue;
    const route = e.routes.find(r => r.id === a.route && !r.retry);
    if ((a.route === '' && a.step === 0) || (route && a.step < route.stops.length))
      out.active = { id: e.id, route: a.route, step: a.step };
  }
  return out;
}

export interface Meeting { here: (stop: string) => boolean; wet: boolean; now: number; evening?:boolean; hasStudy?:(id:string)=>boolean }
export function availableEncounters(s: Encounters, m: Meeting): Offer[] {
  if (s.active) return [];
  return encounters.filter(e => m.here(e.origin) && (!e.rain || m.wet) && !(s.cooldown[e.id] > m.now) && !(e.once && s.done[e.id])
    && (!e.after || s.done[e.after]) && (!e.eveningAfter || (m.evening && s.done[e.eveningAfter])));
}
export function meet(s: Encounters, id: string, action: string, m: Meeting) {
  const result = { changed: false, reward: 0, message: '' };
  const e = encounters.find(q => q.id === id);
  if (!e) return result;
  if (action === 'accept' && availableEncounters(s,m).includes(e)) {
    s.active = { id, route: '', step: 0 };
    return { ...result, changed: true };
  }
  const a = s.active;
  if (a?.id !== id) return result;
  if (action === 'cancel') {
    s.active = null;
    s.cooldown[id] = m.now + 60_000;
    return { ...result, changed: true, message: 'Request put aside.' };
  }
  const route = e.routes.find(r => r.id === (a.route || action));
  if (!route) return result;
  if (!a.route) {
    if (!m.here(e.origin)) return result;
    if (route.retry) return { ...result, message: route.retry };
    a.route = route.id;
  } else {
    const question = e.questions?.[route.stops[a.step]];
    if (question && action === 'retry-'+a.step && m.here(route.stops[a.step])) return { ...result, message:question.hint };
    if (action !== 'deliver-'+a.step || !m.here(route.stops[a.step])) return result;
    if (e.study && !m.hasStudy?.(e.study)) return { ...result, message:'Choose a line for the Main Bazaar observation first.' };
    a.step++;
  }
  if (a.step < route.stops.length) return { ...result, changed: true, message: 'Order updated.' };
  s.active = null;
  s.done[id] = (s.done[id] ?? 0) + 1;
  s.cooldown[id] = m.now + 30 * 60_000;
  return { changed: true, reward: route.pay, message: (e.ending ?? e.title)+' complete · +RM '+route.pay };
}
