// The tackle shop: three upgrade tracks that each change how the game
// plays — rod (cast reach + tension control), bait (rarer fish, faster
// bites), line (how long the red zone forgives you). Prices climb so a
// good day of fishing visibly buys a better evening.

import { ROD_NAMES } from './casting.js';
import { BAIT_NAMES } from './bite-and-hook.js';
import { LINE_NAMES } from './reeling-tension.js';
import { sfx } from './audio-synth.js';

export const TRACKS = [
  {
    id: 'rod', title: 'ROD', names: ROD_NAMES, prices: [0, 140, 380, 900],
    blurb: ['Short casts, twitchy meter', 'Farther casts, steadier meter',
            'Reach the deep centre', 'Long casts, a wide green band'],
  },
  {
    id: 'bait', title: 'BAIT', names: BAIT_NAMES, prices: [0, 110, 320, 750],
    blurb: ['Common fish, slow bites', 'Rare fish notice you sooner',
            'Epic fish come to look', 'Legendaries rise for this'],
  },
  {
    id: 'line', title: 'LINE', names: LINE_NAMES, prices: [0, 120, 340, 800],
    blurb: ['Snaps if you bully it', 'Forgives a longer strain',
            'Holds a surging pike', 'Nearly unbreakable'],
  },
];

export function nextPrice(state, track) {
  const tier = state.gear[track.id];
  if (tier >= track.prices.length - 1) return null;
  return track.prices[tier + 1];
}

// Buy the next tier of a track. Returns a message for the shop footer.
export function buy(state, trackIdx) {
  const track = TRACKS[trackIdx];
  const price = nextPrice(state, track);
  if (price === null) {
    sfx.denied();
    return `Your ${track.title.toLowerCase()} is already the best on the pier.`;
  }
  if (state.coins < price) {
    sfx.denied();
    return `Need ${price} coins — the ${track.names[state.gear[track.id] + 1]} waits. Fish more!`;
  }
  state.coins -= price;
  state.gear[track.id] += 1;
  sfx.buy();
  sfx.coin();
  return `${track.names[state.gear[track.id]]} bought. ${track.blurb[state.gear[track.id]]}.`;
}
