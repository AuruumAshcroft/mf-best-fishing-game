// The fight: hold to reel, release to give line. The fish runs, dives and
// tires; tension must live in the green band. Pin it in the red and the
// line snaps; let it go slack and the hook shakes free. Stronger line and
// a better rod widen the green and slow the strain.

import { PHASE, say } from './game-state.js';
import { WATER_Y, FISHER_X } from './render-water-and-sky.js';
import { sfx } from './audio-synth.js';

export const LINE_NAMES = ['Cotton Line', 'Braided Line', 'Steel Leader', 'Moonthread'];
export const LINE_STRENGTH = [1.0, 1.35, 1.8, 2.4];

export function beginFight(state, species) {
  const rng = state.rng;
  state.fight = {
    species,
    x: state.cast.x,
    y: WATER_Y + 26,
    dist: Math.max(0.25, state.cast.frac),  // 1 = far out, 0 = at the dock
    tension: 0.45,
    stamina: 1,
    runDir: rng() < 0.5 ? -1 : 1,
    runT: 0.6 + rng() * 0.8,
    surge: 0,              // current pull strength 0..1
    strain: 0,             // accumulated red-zone damage
    slackT: 0,             // time spent slack
    leapT: 1.2 + rng() * 1.6,
    leap: 0,               // 0..1 leap arc progress, 0 = in water
    wag: 0,
    clickT: 0,
  };
  state.phase = PHASE.REELING;
  state.phaseT = 0;
  say(state, `Hooked! Hold to reel — keep the tension in the green.`, 3);
}

// Returns 'landed' | 'snapped' | 'escaped' | null.
export function updateFight(state, dt, reeling, spawnSplash) {
  const f = state.fight;
  if (!f) return null;
  const sp = f.species;
  const line = LINE_STRENGTH[state.gear.line];
  const rod = state.gear.rod;

  // The fish decides: run, rest, surge. Tired fish surge less.
  f.runT -= dt;
  if (f.runT <= 0) {
    f.runT = 0.7 + state.rng() * 1.1;
    f.runDir = state.rng() < 0.5 ? -1 : 1;
    f.surge = Math.max(0, Math.min(1, (0.35 + state.rng() * 0.75) * f.stamina * sp.fight / 1.4));
    if (f.surge > 0.75) sfx.strain();
  }
  f.surge = Math.max(0, f.surge - dt * 0.55);
  f.wag += dt * (6 + f.surge * 9);

  // Leaps: the fish breaks the surface when it surges hard.
  f.leapT -= dt;
  if (f.leapT <= 0 && f.leap === 0 && f.surge > 0.45) {
    f.leap = 0.0001;
    spawnSplash(f.x, WATER_Y, 16, 0.9);
    sfx.splash(false);
  }
  if (f.leap > 0) {
    f.leap += dt / 0.72;
    if (f.leap >= 1) {
      f.leap = 0;
      f.leapT = 1.4 + state.rng() * 2.2;
      spawnSplash(f.x, WATER_Y, 20, 1);
      sfx.splash(true);
    }
  }

  // Tension physics: reeling and surging both load the line; giving line
  // (releasing) unloads it. A better rod damps the load rate.
  const load = (reeling ? 0.62 : -0.85) + f.surge * 0.55 * sp.fight;
  const damping = 1 - rod * 0.13;
  f.tension += load * damping * dt;
  f.tension = Math.max(0, Math.min(1.15, f.tension));

  const greenLo = 0.34;
  const greenHi = 0.34 + 0.34 + rod * 0.035;
  const inGreen = f.tension >= greenLo && f.tension <= greenHi;

  // Distance closes only while you reel with the line loaded but safe;
  // a surging fish takes line back.
  if (reeling && inGreen) {
    f.dist -= dt * (0.085 + rod * 0.016) * (1.25 - sp.fight * 0.22);
    f.stamina -= dt * 0.055 * (0.8 + sp.rarity * 0.12);
  } else if (reeling && f.tension > greenHi) {
    f.dist -= dt * 0.03;
    f.stamina -= dt * 0.03;
  }
  if (f.surge > 0.6 && !reeling) f.dist += dt * 0.045 * f.surge;
  f.dist = Math.max(0, Math.min(1, f.dist));
  f.stamina = Math.max(0.12, f.stamina);

  // Strain in the red, escape in the slack.
  if (f.tension > 0.92) {
    f.strain += dt / (0.85 * line);
    if (f.strain >= 1) {
      say(state, `SNAP! The ${sp.name} took your hook and the story with it.`, 3.2);
      sfx.snap();
      return 'snapped';
    }
  } else {
    f.strain = Math.max(0, f.strain - dt * 0.8);
  }
  if (f.tension < 0.14) {
    f.slackT += dt;
    if (f.slackT > 1.15) {
      say(state, `Slack line — the ${sp.name} shook the hook free.`, 3.2);
      sfx.splash(false);
      return 'escaped';
    }
  } else {
    f.slackT = Math.max(0, f.slackT - dt * 1.6);
  }

  // Position on screen follows distance; the fish darts side to side.
  const nearX = FISHER_X + 150;
  const farX = 1180;
  const baseX = nearX + f.dist * (farX - nearX);
  f.x += ((baseX + Math.sin(state.t * 1.9) * 34 * f.runDir) - f.x) * Math.min(1, dt * 3.2);
  const leapH = f.leap > 0 ? Math.sin(f.leap * Math.PI) * 118 : 0;
  f.y = WATER_Y + 30 - leapH + Math.sin(state.t * 3.1) * 5;

  if (reeling) {
    f.clickT -= dt;
    if (f.clickT <= 0) {
      f.clickT = 0.09;
      sfx.reelClick(f.tension);
    }
  }

  if (f.dist <= 0.015) return 'landed';
  return null;
}

export function tensionBand(state) {
  const rod = state.gear.rod;
  return { lo: 0.34, hi: 0.68 + rod * 0.035 };
}
