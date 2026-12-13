// One plain object holds the whole day: where you are, what phase the cast
// is in, coins, gear, the collection log, and the goals. Every other module
// reads or mutates this state; nothing hides in module-level variables.

export const PHASE = {
  AIM: 'aim',         // choosing angle/power, waiting to cast
  FLYING: 'flying',   // line in the air
  WAITING: 'waiting', // bobber in the water, fish circling
  BITE: 'bite',       // the real bite: hook it now or lose it
  REELING: 'reeling', // fish on, tension game
  CAUGHT: 'caught',   // reward card
  LOST: 'lost',       // snapped / escaped message
};

export const GOALS = [
  { id: 'ten',    label: 'Catch 10 fish',        target: 10,  read: (s) => s.day.catches },
  { id: 'kinds',  label: 'Log 8 species',        target: 8,   read: (s) => Object.keys(s.log).length },
  { id: 'coins',  label: 'Earn 600 coins today', target: 600, read: (s) => s.day.coins },
  { id: 'legend', label: 'Land a Legendary',     target: 1,   read: (s) => (s.day.legendary ? 1 : 0) },
];

export function newGame(rng) {
  return {
    rng,
    t: 0,                       // seconds since load, drives animation
    spot: 2,                    // start on the lantern pier: prettiest frame
    time: 3,                    // ...at night, lanterns lit
    phase: PHASE.AIM,
    phaseT: 0,
    coins: 120,
    gear: { rod: 0, bait: 0, line: 0 },
    day: { catches: 0, coins: 0, best: null, legendary: false, casts: 0 },
    log: {},                    // speciesId -> { count, bestKg }
    aim: { angle: 0.72, power: 0, charging: false, dir: 1 },
    cast: null,                 // { x, y, vx, vy, zone, frac } while flying/waiting
    shadows: [],                // fish silhouettes circling the bobber
    bite: null,                 // { species, timer, nibbles, nextNibble, hooked }
    fight: null,                // reeling state, see reeling-tension.js
    lastCatch: null,            // { species, kg, coins, isNew, sizeFrac }
    message: '',
    messageT: 0,
    particles: [],
    ripples: [],
    shake: 0,
    overlay: null,              // null | 'log' | 'shop' | 'help'
    won: false,
    muted: false,
  };
}

export function say(state, text, seconds = 2.4) {
  state.message = text;
  state.messageT = seconds;
}

// Every landed fish nudges the clock: dawn -> day -> dusk -> night -> dawn.
// The sky, the feeding fish and the best spot all change with it.
export function advanceClock(state) {
  if (state.day.catches > 0 && state.day.catches % 3 === 0) {
    state.time = (state.time + 1) % 4;
    return true;
  }
  return false;
}

export function recordCatch(state, species, kg, coins) {
  const entry = state.log[species.id] || { count: 0, bestKg: 0 };
  const isNew = entry.count === 0;
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, kg);
  state.log[species.id] = entry;
  state.day.catches += 1;
  state.day.coins += coins;
  state.coins += coins;
  if (species.rarity === 3) state.day.legendary = true;
  if (!state.day.best || kg > state.day.best.kg) {
    state.day.best = { name: species.name, kg };
  }
  const clockMoved = advanceClock(state);
  state.won = GOALS.every((g) => g.read(state) >= g.target);
  return { isNew, clockMoved };
}

export function goalsDone(state) {
  return GOALS.filter((g) => g.read(state) >= g.target).length;
}
