import type { Save2 } from './save2.ts';

/** Achievements are derived from existing receipts, so older saves immediately receive earned finishes. */
export function finishes(s: Save2) {
  const jobs = s.jobs.delivery + s.jobs.taxi + s.jobs.ride + s.jobs.express + s.jobs.cargo + Object.values(s.encounters.done).reduce((a,b) => a+b,0);
  return [
    { id:'river', title:'River explorer', task:'Stamp two different landmarks', value:s.passport.stamps.length, target:2, paint:0x187e84, colour:'River teal' },
    { id:'runner', title:'City regular', task:'Complete three jobs or street requests', value:jobs, target:3, paint:0xb85630, colour:'Terracotta' },
    { id:'driver', title:'Steady driver', task:'Score 75 in precision stop', value:s.trials.precision ?? 0, target:75, paint:0x585091, colour:'Evening violet' },
  ];
}

export function careerProfile(s: Save2) {
  const walks = Object.values(s.daily).filter(mask => mask === 3).length;
  const requests = Object.values(s.encounters.done).reduce((sum, count) => sum + count, 0);
  const completed = s.jobs.taxi + s.jobs.delivery + s.jobs.ride + s.jobs.express + s.jobs.cargo + walks + requests + Number(!!s.adventure.last);
  return {
    // (each is told once: the business desks and the history line say when it is finished)
    stories: { guide: !!s.encounters.done.guide, proof: !!s.encounters.done.proof },
    history: s.encounters.done.proof ? 'Mira and Inez signed your two-sided proof. Both stories complete.' : s.encounters.done.guide ? 'Mira left a sketch at Second Impression Studio. Visit Main Bazaar.' : 'Meet Mira at the Waterfront for a first guide commission.',
    taxiTip: s.trials.taxiTip ?? 0, rating: s.rating.toFixed(1), completed, reputation: completed >= 8 ? 'Neighbourhood regular' : completed >= 2 ? 'Familiar face' : 'New arrival',
    taxi: s.jobs.taxi, delivery: s.jobs.delivery, stamps: s.passport.stamps.length,
    next: s.jobs.taxi < 2 ? 'Finish two taxi fares to meet Inez, the print collector.' : 'Inez now books private taxi commissions.',
  };
}
