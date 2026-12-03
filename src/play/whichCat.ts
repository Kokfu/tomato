import type { Adventure } from './adventure.ts';

export const directions = [
  { id: 'gate', label: 'Leave the Chinatown gate behind and head west along Jalan Padungan.' },
  { id: 'china', label: 'Head back towards Jalan China, where you collected the envelope.' },
  { id: 'river', label: 'At the river, follow the Waterfront promenade back to the starting point.' },
];
export const questions: Record<string,string> = { street: 'Which street?', view: 'What can you see?', clue: 'Another clue?' };
export const invitation = 'River behind you, yellow car near Jalan China. I left an envelope at its usual parking spot. Can you bring it to me?';
export const whichCat: Adventure = {
  id: 'which-cat', version: 1, objectives: [
    { id: 'envelope', title: 'Collect the envelope', message: 'Look by the hatchback’s usual parking spot near Jalan China. You can pick it up on foot.', place: 'Jalan China parking spot', reward: 4 },
    { id: 'riddle', title: 'Which cat?', message: '“Meet me by the cat.” A second message arrives. “Wait. You know which one I mean, right?”', hints: [
      { id: 'street', label: '“Jalan Padungan. Keep going east past the Jalan Abell junction.”' },
      { id: 'view', label: '“There’s a big tiled gate stretching over the road behind me.”' },
      { id: 'clue', label: '“One big white cat. If you see a whole committee of little ones, keep going!”' },
    ], replies: [
      { id: 'column', label: 'Cat Column · Jalan Abell junction', retry: '“Four cats and still no envelope? Those little ones can keep a secret. Try the other end of Padungan.”' },
      { id: 'great', label: 'Great Cat · east end of Jalan Padungan' },
    ] },
    { id: 'meeting', title: 'Meet at the Great Cat', message: 'Head east along Jalan Padungan. Stop beside the Great Cat near the Chinatown gate.', place: 'Great Cat of Kuching' },
    { id: 'observe', title: 'Spot your friend', message: '“Over here, across from the cat! Look up. What stretches over the road behind it?”', reward: 10, replies: [
      { id: 'bridge', label: 'A pedestrian bridge', retry: '“I’d have to climb pretty high to wave from there! Look at the roof over the road.”' },
      { id: 'paifang', label: 'A roofed gateway' },
    ] },
    { id: 'remember', title: 'Leave yourself directions', message: '“Thanks for the envelope! Which two sights would you use to find your way back?”', select: 2, replies: directions },
    { id: 'home', title: 'Return to the Waterfront', message: 'Walk to the promenade or park on the riverfront road nearby.', place: 'Kuching Waterfront', reward: 8 },
  ],
};

