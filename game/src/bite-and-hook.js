// Waiting and the bite: fish shadows circle the bobber, nibbles dip it a
// little (fake-outs — striking then scares the fish), and the real bite
// plunges it under with a splash and a short hook window. Reading the
// bobber beats mashing: early or late and the fish is gone.

import { PHASE, say } from './game-state.js';
import { pickSpecies } from './fish-species.js';
import { WATER_Y } from './render-water-and-sky.js';
import { sfx } from './audio-synth.js';

export const BAIT_NAMES = ['Worms', 'Glow Grubs', 'Silver Lure', 'Lantern Moth'];
export const BAIT_WAIT = [1.0, 0.82, 0.68, 0.55]; // bite comes sooner

export function beginWait(state) {
  const rng = state.rng;
  const species = pickSpecies(rng, state.spot, state.time, state.cast.zone, state.gear.bait);
  const wait = (2.6 + rng() * 4.2) * BAIT_WAIT[state.gear.bait];
  state.bite = {
    species,
    timer: wait,
    nibblesLeft: 1 + Math.floor(rng() * 3),
    nextNibble: 0.9 + rng() * 1.6,
    nibbleDip: 0,
    window: 0,          // hook window remaining once the real bite hits
    bobDip: 0,          // current visual dip of the bobber
  };
  // Decorative shadows drifting under the surface near the bobber.
  state.shadows = [];
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    state.shadows.push({
      species: pickSpecies(rng, state.spot, state.time, state.cast.zone, 0),
      x: state.cast.x + (rng() - 0.5) * 460,
      y: WATER_Y + 46 + rng() * 130,
      dir: rng() < 0.5 ? -1 : 1,
      speed: 22 + rng() * 40,
      wag: rng() * 6.28,
      curious: i === 0,
    });
  }
}

export function updateWait(state, dt, spawnRipple, spawnSplash) {
  const b = state.bite;
  if (!b) return;
  b.timer -= dt;
  b.nibbleDip = Math.max(0, b.nibbleDip - dt * 2.6);

  // The curious shadow closes in as the bite approaches.
  for (const s of state.shadows) {
    s.wag += dt * (4 + s.speed * 0.05);
    if (s.curious && state.cast) {
      const target = state.cast.x + Math.sin(state.t * 0.9) * 46;
      const dx = target - s.x;
      s.x += Math.max(-1, Math.min(1, dx * 0.02)) * (26 + (1 - Math.max(0, b.timer) / 6) * 46) * dt;
      s.dir = dx >= 0 ? 1 : -1;
      s.y += ((WATER_Y + 34) - s.y) * dt * 0.7;
    } else {
      s.x += s.dir * s.speed * dt;
      if (s.x < 360) s.dir = 1;
      if (s.x > 1240) s.dir = -1;
    }
  }

  if (b.nibblesLeft > 0 && b.timer > 0.7) {
    b.nextNibble -= dt;
    if (b.nextNibble <= 0) {
      b.nibblesLeft -= 1;
      b.nextNibble = 0.8 + state.rng() * 1.5;
      b.nibbleDip = 1;
      spawnRipple(state.cast.x, WATER_Y + 4, 0.55);
      sfx.nibble();
    }
  }

  b.bobDip = b.nibbleDip * 7;

  if (b.timer <= 0) {
    state.phase = PHASE.BITE;
    state.phaseT = 0;
    b.window = 0.85 - Math.min(0.3, b.species.rarity * 0.09);
    b.bobDip = 30;
    spawnRipple(state.cast.x, WATER_Y + 4, 1.5);
    spawnSplash(state.cast.x, WATER_Y, 22, 1);
    sfx.bite();
  }
}

// Returns 'hooked' | 'early' | 'late' | null for a strike attempt.
export function strike(state) {
  if (state.phase === PHASE.WAITING) {
    say(state, 'Too early — that was only a nibble. The fish bolted.', 2.6);
    sfx.splash(false);
    return 'early';
  }
  if (state.phase === PHASE.BITE) {
    sfx.hook();
    return 'hooked';
  }
  return null;
}

export function updateBite(state, dt) {
  const b = state.bite;
  if (!b) return false;
  b.window -= dt;
  b.bobDip = 30 + Math.sin(state.t * 26) * 5;
  if (b.window <= 0) {
    say(state, 'Too late — it felt the hook and spat the bait.', 2.6);
    sfx.splash(false);
    return true; // bite missed
  }
  return false;
}
