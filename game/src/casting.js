// Casting: aim the rod, hold to charge the power meter, release and the
// bobber flies a parabola into the water. Where it lands matters — the
// reeds, open water and the deep centre hold different fish, and a better
// rod throws farther and steadies the meter.

import { PHASE, say } from './game-state.js';
import { zoneForCast, ZONE_LABEL } from './spots-and-times.js';
import { CAST_MIN_X, CAST_MAX_X, WATER_Y } from './render-water-and-sky.js';
import { sfx } from './audio-synth.js';

export const ROD_NAMES = ['Bamboo Rod', 'Cedar Rod', 'Carbon Rod', 'Lantern Rod'];
export const ROD_REACH = [0.78, 0.88, 0.96, 1.05];   // fraction of full cast
export const ROD_CONTROL = [1.0, 0.85, 0.7, 0.55];  // meter speed multiplier

export function startCharge(state) {
  if (state.phase !== PHASE.AIM) return;
  state.aim.charging = true;
  state.aim.power = 0;
  state.aim.dir = 1;
}

export function updateCharge(state, dt) {
  if (!state.aim.charging) return;
  const speed = 1.15 * ROD_CONTROL[state.gear.rod];
  state.aim.power += state.aim.dir * speed * dt;
  if (state.aim.power >= 1) { state.aim.power = 1; state.aim.dir = -1; }
  if (state.aim.power <= 0) { state.aim.power = 0; state.aim.dir = 1; }
}

export function releaseCast(state, tip) {
  if (state.phase !== PHASE.AIM || !state.aim.charging) return;
  state.aim.charging = false;
  const power = Math.max(0.12, state.aim.power);
  const reach = ROD_REACH[state.gear.rod];
  const frac = Math.min(1, power * reach);
  const targetX = CAST_MIN_X + frac * (CAST_MAX_X - CAST_MIN_X);
  const flight = 0.75 + frac * 0.55;
  const vx = (targetX - tip.x) / flight;
  // Solve vy so the bobber lands on the waterline after `flight` seconds.
  const g = 1150;
  const vy = (WATER_Y - tip.y) / flight - 0.5 * g * flight;
  state.cast = {
    x: tip.x, y: tip.y, vx, vy, g,
    targetX, frac, zone: zoneForCast(frac), landed: false,
  };
  state.phase = PHASE.FLYING;
  state.phaseT = 0;
  state.day.casts += 1;
  sfx.cast();
}

export function updateFlight(state, dt, spawnRipple, spawnSplash) {
  const c = state.cast;
  if (!c) return false;
  c.vy += c.g * dt;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  if (c.y >= WATER_Y && c.vy > 0) {
    c.y = WATER_Y;
    c.landed = true;
    state.phase = PHASE.WAITING;
    state.phaseT = 0;
    spawnRipple(c.x, WATER_Y + 4, 1);
    spawnSplash(c.x, WATER_Y, 10, 0.6);
    sfx.plop();
    say(state, `Bobber down in ${ZONE_LABEL[c.zone]} — watch it. Small dips are lies.`, 3.2);
    return true;
  }
  return false;
}

export function reelIn(state) {
  state.cast = null;
  state.bite = null;
  state.fight = null;
  state.shadows = [];
  state.phase = PHASE.AIM;
  state.phaseT = 0;
  state.aim.power = 0;
}
