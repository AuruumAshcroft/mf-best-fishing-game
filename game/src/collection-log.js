// The collection log's bookkeeping: how many species are found, which are
// still silhouettes, and the day's worth in one summary the log screen and
// the reward card both read. Drawing lives in main.js; counting lives here.

import { SPECIES } from './fish-species.js';
import { GOALS } from './game-state.js';

export function logProgress(state) {
  const found = SPECIES.filter((s) => state.log[s.id]);
  return {
    found: found.length,
    total: SPECIES.length,
    missing: SPECIES.filter((s) => !state.log[s.id]),
    rarest: found.reduce((best, s) => (best && best.rarity >= s.rarity ? best : s), null),
  };
}

export function dayWorth(state) {
  return {
    catches: state.day.catches,
    coins: state.day.coins,
    best: state.day.best,
    goals: GOALS.map((g) => ({
      label: g.label,
      done: g.read(state) >= g.target,
      progress: Math.min(g.read(state), g.target),
      target: g.target,
    })),
  };
}

// A one-line hint for the next missing species: where and when it feeds.
// Shown under the grid so the log doubles as a field guide.
export function nextHint(state) {
  const { missing } = logProgress(state);
  if (missing.length === 0) return 'Every species logged. The tide keeps no secrets now.';
  const s = missing[0];
  const spots = ['Reed Pond', 'River Bend', 'Lantern Pier'];
  const times = ['dawn', 'daytime', 'dusk', 'night'];
  const where = s.spot === -1 ? 'any spot' : spots[s.spot];
  const when = s.time === -1 ? 'any hour' : times[s.time];
  return `Still out there: something ${s.rarity >= 2 ? 'big' : 'new'} at ${where}, ${when}, in ${s.zone === 'any' ? 'any water' : 'the ' + s.zone + ' water'}.`;
}
