// Lantern Tide — a complete fishing day in one canvas.
// Cast into the reeds, open water or the deep centre; read nibbles from the
// real bite; fight the fish on a tension line; sell the catch, upgrade the
// tackle, fill the collection log across three spots and four hours.
// This module wires input, the frame loop, HUD and overlays together; the
// rules live in casting.js, bite-and-hook.js, reeling-tension.js,
// shop-and-upgrades.js and fish-species.js, the painting in
// render-water-and-sky.js and render-fish.js.

import { PHASE, GOALS, newGame, say, recordCatch, goalsDone } from './game-state.js';
import { SPECIES, RARITY, weighAndPrice } from './fish-species.js';
import { SPOTS, TIMES, ZONE_LABEL } from './spots-and-times.js';
import { W, H, WATER_Y, drawScene, drawFisher, drawLantern, panel, roundRect, text } from './render-water-and-sky.js';
import { drawFish } from './render-fish.js';
import { startCharge, updateCharge, releaseCast, updateFlight, reelIn, ROD_NAMES } from './casting.js';
import { beginWait, updateWait, strike, updateBite, BAIT_NAMES } from './bite-and-hook.js';
import { beginFight, updateFight, tensionBand, LINE_NAMES } from './reeling-tension.js';
import { TRACKS, nextPrice, buy } from './shop-and-upgrades.js';
import { logProgress, nextHint } from './collection-log.js';
import { ensureAudio, sfx } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = parseInt(params.get('seed') || '7', 10);
const state = newGame(mulberry32(seed));
const input = { held: false, mouseX: W / 2, mouseY: H / 2 };
let shopMessage = 'Better tackle, better fish. Keys 1-3 or click BUY.';
let lastTip = { x: 470, y: 210 };
let rodAngle = -0.72;
let rodBend = 0.04;

// ---------- particles & ripples ----------
function spawnSplash(x, y, count, power) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (state.rng() - 0.5) * 1.7;
    const sp = (90 + state.rng() * 240) * power;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.55 + state.rng() * 0.5, max: 1, r: 2 + state.rng() * 3.6,
    });
  }
}
function spawnRipple(x, y, scale) {
  state.ripples.push({ x, y, r: 6, max: 64 * scale, a: 0.75 });
}
function updateFx(dt) {
  for (const p of state.particles) {
    p.vy += 760 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < WATER_Y + 26);
  for (const r of state.ripples) {
    r.r += dt * 62;
    r.a -= dt * 0.55;
  }
  state.ripples = state.ripples.filter((r) => r.a > 0);
  state.shake = Math.max(0, state.shake - dt * 26);
}

// ---------- flow ----------
function landFish() {
  const sp = state.fight.species;
  const { kg, coins, sizeFrac } = weighAndPrice(state.rng, sp);
  const { isNew, clockMoved } = recordCatch(state, sp, kg, coins);
  state.lastCatch = { species: sp, kg, coins, isNew, sizeFrac, clockMoved };
  state.phase = PHASE.CAUGHT;
  state.phaseT = 0;
  state.shake = sp.rarity >= 2 ? 9 : 4;
  spawnSplash(state.fight.x, WATER_Y, 30, 1.2);
  sfx.splash(true);
  sfx.jingle(sp.rarity);
  setTimeout(() => sfx.coin(), 420);
}

function loseFish(kind) {
  state.phase = PHASE.LOST;
  state.phaseT = 0;
  if (state.fight) spawnSplash(state.fight.x, WATER_Y, 18, 0.9);
}

function pressAction() {
  ensureAudio();
  if (state.overlay) return;
  if (state.phase === PHASE.AIM) startCharge(state);
  else if (state.phase === PHASE.WAITING || state.phase === PHASE.BITE) {
    const result = strike(state);
    if (result === 'hooked') beginFight(state, state.bite.species);
    else if (result === 'early') { reelIn(state); }
  } else if (state.phase === PHASE.CAUGHT || state.phase === PHASE.LOST) {
    reelIn(state);
  }
}

function releaseAction() {
  if (state.phase === PHASE.AIM && state.aim.charging) {
    releaseCast(state, lastTip);
  }
}

function switchSpot(idx) {
  if (state.phase !== PHASE.AIM && state.phase !== PHASE.CAUGHT && state.phase !== PHASE.LOST) {
    say(state, 'Reel in first — then we walk.', 2);
    return;
  }
  reelIn(state);
  state.spot = idx;
  say(state, `${SPOTS[idx].name} — ${SPOTS[idx].tagline}.`, 3.4);
  sfx.plop();
}

// ---------- update ----------
function update(dt) {
  state.t += dt;
  state.phaseT += dt;
  if (state.messageT > 0) state.messageT -= dt;
  updateFx(dt);
  if (state.overlay) return;

  // Rod pose follows the phase: raised to aim, low and bent in a fight.
  let targetAngle = -0.72;
  let targetBend = 0.04;
  if (state.aim.charging) targetAngle = -0.72 - state.aim.power * 0.38;
  if (state.phase === PHASE.FLYING) targetAngle = -0.28;
  if (state.phase === PHASE.WAITING || state.phase === PHASE.BITE) targetAngle = -0.52;
  if (state.phase === PHASE.REELING && state.fight) {
    targetAngle = -0.95 + state.fight.tension * 0.3;
    targetBend = 0.25 + state.fight.tension * 0.75;
  }
  rodAngle += (targetAngle - rodAngle) * Math.min(1, dt * 7);
  rodBend += (targetBend - rodBend) * Math.min(1, dt * 7);

  updateCharge(state, dt);

  if (state.phase === PHASE.FLYING) {
    if (updateFlight(state, dt, spawnRipple, spawnSplash)) beginWait(state);
  } else if (state.phase === PHASE.WAITING) {
    updateWait(state, dt, spawnRipple, spawnSplash);
  } else if (state.phase === PHASE.BITE) {
    if (updateBite(state, dt)) reelIn(state);
  } else if (state.phase === PHASE.REELING) {
    const result = updateFight(state, dt, input.held, spawnSplash);
    if (result === 'landed') landFish();
    else if (result) loseFish(result);
  }
}

// ---------- drawing helpers ----------
function drawLineTo(x, y, sag, color = 'rgba(240,248,255,0.9)', width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(lastTip.x, lastTip.y);
  const mx = (lastTip.x + x) / 2;
  const my = Math.min(lastTip.y, y) + sag;
  ctx.quadraticCurveTo(mx, my, x, y);
  ctx.stroke();
}

function drawBobber(x, y, dip) {
  const by = y + dip + Math.sin(state.t * 2.6) * 2.2;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, WATER_Y + 5, 17, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath();
  ctx.arc(x, by, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, by, 11, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,35,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, by, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd23c';
  ctx.fillRect(x - 2, by - 24, 4, 14);
  ctx.beginPath();
  ctx.arc(x, by - 26, 5, 0, Math.PI * 2);
  ctx.fill();
  return by;
}

function drawShadows() {
  for (const s of state.shadows) {
    drawFish(ctx, s.species, s.x, s.y, 30 * s.species.size, {
      flip: s.dir < 0, wag: s.wag, silhouette: true, alpha: 0.55,
    });
  }
}

function drawFx() {
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(230,245,255,${Math.max(0, r.a)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235,248,255,0.92)';
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- drawn icons (no emoji glyphs: they tofu in headless Chrome) ----------
function drawFishIcon(x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#2e7fb8';                              // tail
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(-19, -9);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-19, 9);
  ctx.closePath();
  ctx.fill();
  const body = ctx.createLinearGradient(0, -9, 0, 9);    // body
  body.addColorStop(0, '#6fd3f7');
  body.addColorStop(1, '#2e8fc4');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.quadraticCurveTo(-2, -10, 9, -7);
  ctx.quadraticCurveTo(18, -3, 19, 0);
  ctx.quadraticCurveTo(18, 3, 9, 7);
  ctx.quadraticCurveTo(-2, 10, -11, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';                // belly shine
  ctx.beginPath();
  ctx.ellipse(4, 4, 9, 3.2, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c5f8a';                              // fin
  ctx.beginPath();
  ctx.moveTo(-1, -6);
  ctx.quadraticCurveTo(3, -13, 8, -7);
  ctx.quadraticCurveTo(3, -4, -1, -6);
  ctx.fill();
  ctx.fillStyle = '#10222e';                              // eye
  ctx.beginPath();
  ctx.arc(12, -2, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(12.7, -2.7, 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoinIcon(x, y, r = 12) {
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0a832';
  ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = Math.max(1.4, r * 0.14);
  ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.36, y - r * 0.42, r * 0.3, r * 0.16, -0.7, 0, Math.PI * 2);
  ctx.fill();
}

function drawCheckIcon(x, y, color = '#7ee787', s = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y);
  ctx.lineTo(x - 2 * s, y + 5 * s);
  ctx.lineTo(x + 8 * s, y - 6 * s);
  ctx.stroke();
}

function drawTrophyIcon(x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();                                        // cup
  ctx.moveTo(-10, -13);
  ctx.lineTo(10, -13);
  ctx.quadraticCurveTo(10, 2, 0, 4);
  ctx.quadraticCurveTo(-10, 2, -10, -13);
  ctx.fill();
  ctx.strokeStyle = '#f0a832';                            // handles
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-12, -8, 5, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(12, -8, 5, Math.PI * 1.5, Math.PI * 0.6);
  ctx.stroke();
  ctx.fillStyle = '#f0a832';                              // stem + base
  ctx.fillRect(-2.5, 4, 5, 6);
  ctx.fillRect(-8, 10, 16, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';                // shine
  ctx.beginPath();
  ctx.ellipse(-4.5, -7, 2.4, 5, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- HUD ----------
function drawHud() {
  // Top bar: title, spot/time, coins, catches. Never over the water play.
  panel(ctx, 14, 12, 1252, 62, 14);
  drawLantern(ctx, 52, 43, state);
  text(ctx, 'LANTERN TIDE', 82, 36, 30, '#ffd98a');
  text(ctx, 'a fishing day', 84, 60, 15, '#bcd9ea', 'left', 600);
  const spot = SPOTS[state.spot];
  const time = TIMES[state.time];
  text(ctx, `${spot.name}  ·  ${time.label}`, 640, 34, 26, '#ffffff', 'center');
  text(ctx, spot.tagline, 640, 59, 15, '#bcd9ea', 'center', 600);
  // Coins + catches, big enough to read at thumbnail size.
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(972, 43, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8860b';
  ctx.beginPath(); ctx.arc(972, 43, 10.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, `${state.coins}`, 996, 43, 30, '#ffd98a');
  drawFishIcon(1110, 43, 1);
  text(ctx, `${state.day.catches} caught`, 1136, 43, 24, '#ffffff');
  // Spot tabs.
  SPOTS.forEach((s, i) => {
    const x = 14 + i * 196;
    const active = i === state.spot;
    roundRect(ctx, x, 84, 186, 40, 10);
    ctx.fillStyle = active ? 'rgba(255,179,92,0.92)' : 'rgba(10,22,34,0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,160,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `${i + 1}  ${s.name}`, x + 93, 105, 19, active ? '#2c1c08' : '#e8f2f8', 'center');
  });
  roundRect(ctx, 1010, 84, 256, 40, 10);
  ctx.fillStyle = 'rgba(10,22,34,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.6)';
  ctx.stroke();
  text(ctx, 'L  Log & Shop    ?  Help', 1138, 105, 18, '#e8f2f8', 'center');
}

function hintFor() {
  switch (state.phase) {
    case PHASE.AIM: return state.aim.charging
      ? 'Release to cast! Farther = deeper water, bigger fish.'
      : 'Hold SPACE / mouse to charge the cast · 1-3 change spot · L log & shop';
    case PHASE.FLYING: return '...';
    case PHASE.WAITING: return 'Watch the bobber. Small dips are nibbles — wait for the plunge!';
    case PHASE.BITE: return 'NOW! Press SPACE / click to hook it!';
    case PHASE.REELING: return 'Hold to reel, release to give line. Keep tension in the GREEN.';
    case PHASE.CAUGHT: return 'Press SPACE / click to cast again.';
    case PHASE.LOST: return 'Press SPACE / click to cast again.';
    default: return '';
  }
}

function drawHintAndMessage() {
  if (state.messageT > 0 && state.message) {
    ctx.font = '800 24px "Trebuchet MS", system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 44;
    panel(ctx, (W - w) / 2, 132, w, 46, 12);
    text(ctx, state.message, W / 2, 156, 24, '#ffe9c4', 'center');
  }
  panel(ctx, 240, H - 52, 800, 40, 12);
  text(ctx, hintFor(), W / 2, H - 31, 20, '#e8f2f8', 'center', 700);
}

function drawPowerMeter() {
  if (state.phase !== PHASE.AIM) return;
  const x = 440, y = H - 118, w = 560, h = 30;
  panel(ctx, x - 16, y - 40, w + 32, 92, 14);
  text(ctx, 'CAST POWER', x, y - 18, 19, '#ffd98a');
  text(ctx, 'reeds        open water        deep centre', x + w, y - 18, 16, '#bcd9ea', 'right', 600);
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  // Zone bands.
  const zones = [[0, 0.38, '#4e9b5e'], [0.38, 0.72, '#3e9db8'], [0.72, 1, '#7c5cbf']];
  for (const [a, b, c] of zones) {
    ctx.fillStyle = c;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x + a * w, y, (b - a) * w, h);
  }
  ctx.globalAlpha = 1;
  if (state.aim.charging || state.aim.power > 0) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7ee787');
    grad.addColorStop(0.7, '#ffd23c');
    grad.addColorStop(1, '#ff7b54');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, Math.max(10, state.aim.power * w), h, 9);
    ctx.fill();
    // Dotted flight preview.
    const frac = Math.min(1, Math.max(0.12, state.aim.power) * [0.78, 0.88, 0.96, 1.05][state.gear.rod]);
    const targetX = 430 + frac * 780;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 1; i <= 14; i++) {
      const t = i / 14;
      const px = lastTip.x + (targetX - lastTip.x) * t;
      const py = lastTip.y + (WATER_Y - lastTip.y) * t - Math.sin(t * Math.PI) * (90 + frac * 130);
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(targetX, WATER_Y + 5, 26, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTensionMeter() {
  const f = state.fight;
  if (!f) return;
  const x = 330, y = H - 132, w = 620, h = 34;
  panel(ctx, x - 18, y - 66, w + 36, 138, 14);
  const sp = f.species;
  text(ctx, `${sp.name} on the line!`, x, y - 42, 25, RARITY[sp.rarity].color);
  text(ctx, f.surge > 0.6 ? 'IT RUNS — give line!' : (input.held ? 'Reeling...' : 'Hold to reel'), x + w, y - 42, 20, '#ffe9c4', 'right');
  // Tension bar with green band.
  const band = tensionBand(state);
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = '#26313d';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,90,70,0.75)';
  ctx.fillRect(x + 0.92 * w, y, 0.08 * w, h);
  ctx.fillStyle = 'rgba(255,210,60,0.5)';
  ctx.fillRect(x + band.hi * w, y, (0.92 - band.hi) * w, h);
  ctx.fillStyle = '#3fae5a';
  ctx.fillRect(x + band.lo * w, y, (band.hi - band.lo) * w, h);
  text(ctx, 'SLACK', x + 8, y + h / 2, 15, '#bcd9ea');
  text(ctx, 'GREEN = REELING', x + ((band.lo + band.hi) / 2) * w, y + h / 2, 16, '#eaffea', 'center');
  text(ctx, 'SNAP!', x + w - 8, y + h / 2, 15, '#ffe2dc', 'right');
  // Needle.
  const nx = x + Math.min(1, f.tension) * w;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, y - 10);
  ctx.lineTo(nx - 11, y - 26);
  ctx.lineTo(nx + 11, y - 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(nx - 3, y - 4, 6, h + 8);
  if (f.strain > 0.05) {
    ctx.fillStyle = `rgba(255,60,40,${0.25 + f.strain * 0.5})`;
    ctx.fillRect(x, y, w, h);
  }
  // Distance + stamina mini bars.
  const by = y + h + 14;
  text(ctx, 'DISTANCE', x, by + 8, 15, '#bcd9ea');
  roundRect(ctx, x + 108, by, 190, 15, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  ctx.fillStyle = '#4fc3f7';
  roundRect(ctx, x + 108, by, Math.max(8, f.dist * 190), 15, 7); ctx.fill();
  text(ctx, 'FISH TIRED', x + 330, by + 8, 15, '#bcd9ea');
  roundRect(ctx, x + 438, by, 182, 15, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  ctx.fillStyle = '#ffb35c';
  roundRect(ctx, x + 438, by, Math.max(8, (1 - f.stamina) * 182), 15, 7); ctx.fill();
}

function drawBitePrompt() {
  if (state.phase !== PHASE.BITE || !state.cast) return;
  const x = state.cast.x;
  const pulse = 1 + Math.sin(state.t * 14) * 0.1;
  ctx.save();
  ctx.translate(x, WATER_Y - 118);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.stroke();
  text(ctx, '!', 0, 2, 58, '#ffffff', 'center');
  ctx.restore();
  panel(ctx, x - 170, WATER_Y - 66, 340, 48, 12);
  text(ctx, 'HOOK IT!  SPACE / CLICK', x, WATER_Y - 41, 25, '#ffd98a', 'center');
}

function drawCatchCard() {
  const c = state.lastCatch;
  if (!c) return;
  const sp = c.species;
  const pop = Math.min(1, state.phaseT * 3.2);
  const scale = 0.82 + 0.18 * (1 - Math.pow(1 - pop, 3));
  ctx.fillStyle = 'rgba(4,10,18,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2 - 16);
  ctx.scale(scale, scale);
  roundRect(ctx, -330, -238, 660, 476, 22);
  ctx.fillStyle = 'rgba(10,22,34,0.96)';
  ctx.fill();
  panel(ctx, -330, -238, 660, 476, 22);
  ctx.strokeStyle = RARITY[sp.rarity].color;
  ctx.lineWidth = 4;
  roundRect(ctx, -330, -238, 660, 476, 22);
  ctx.stroke();
  text(ctx, c.isNew ? 'NEW SPECIES!' : 'CAUGHT!', 0, -196, 34, '#ffd98a', 'center');
  // Fish portrait with a soft radial backdrop.
  const g = ctx.createRadialGradient(0, -52, 10, 0, -52, 240);
  g.addColorStop(0, RARITY[sp.rarity].color + '55');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-320, -190, 640, 280);
  const lenFactor = { eel: 1.7, long: 1.35, cat: 1.25, koi: 1.2, round: 1.0, flat: 0.85 }[sp.shape] || 1;
  const portrait = Math.min(76 * sp.size * (0.85 + c.sizeFrac * 0.35), 196 / lenFactor);
  drawFish(ctx, sp, 18, -52, portrait, {
    wag: state.t * 7, angle: Math.sin(state.t * 2.2) * 0.06,
  });
  text(ctx, sp.name, 0, 52, 46, '#ffffff', 'center');
  // Rarity pill.
  const label = RARITY[sp.rarity].name.toUpperCase();
  ctx.font = '800 21px "Trebuchet MS", system-ui, sans-serif';
  const pw = ctx.measureText(label).width + 40;
  roundRect(ctx, -pw / 2, 78, pw, 38, 19);
  ctx.fillStyle = RARITY[sp.rarity].color;
  ctx.fill();
  text(ctx, label, 0, 98, 21, '#1c2430', 'center');
  text(ctx, `${c.kg.toFixed(1)} kg`, -150, 158, 34, '#bcd9ea', 'center');
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(24, 158, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8860b';
  ctx.beginPath(); ctx.arc(24, 158, 11, 0, Math.PI * 2); ctx.fill();
  text(ctx, `+${c.coins} coins`, 168, 158, 34, '#ffd98a', 'center');
  const kinds = logProgress(state).found;
  text(ctx, `Collection ${kinds} / ${SPECIES.length} species   ·   ${state.day.catches} caught today   ·   Goals ${goalsDone(state)}/${GOALS.length}`,
    0, 204, 20, '#e8f2f8', 'center', 700);
  ctx.restore();
  if (c.clockMoved) {
    panel(ctx, W / 2 - 260, H - 118, 520, 44, 12);
    text(ctx, `The light changes — now ${TIMES[state.time].label}. New fish feed.`, W / 2, H - 95, 20, '#ffe9c4', 'center');
  }
  if (state.won) {
    panel(ctx, W / 2 - 330, 92, 660, 52, 14);
    drawTrophyIcon(W / 2 - 318, 119, 1.15);
    text(ctx, 'PERFECT DAY — every goal complete! Keep fishing.', W / 2 + 14, 119, 24, '#ffd98a', 'center');
  }
}

function drawLogShop() {
  ctx.fillStyle = 'rgba(4,10,18,0.8)';
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 36, 30, 1208, 660, 20);
  ctx.fillStyle = 'rgba(10,22,34,0.97)';
  ctx.fill();
  panel(ctx, 36, 30, 1208, 660, 20);
  text(ctx, 'COLLECTION LOG', 70, 72, 32, '#ffd98a');
  const kinds = logProgress(state).found;
  text(ctx, `${kinds} / ${SPECIES.length} species found · ${nextHint(state)}`, 70, 104, 17.5, '#bcd9ea', 'left', 600);
  // Species grid 6 x 3.
  SPECIES.forEach((sp, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 64 + col * 128;
    const y = 128 + row * 128;
    const entry = state.log[sp.id];
    roundRect(ctx, x, y, 118, 118, 12);
    ctx.fillStyle = entry ? 'rgba(38,64,84,0.9)' : 'rgba(16,28,40,0.9)';
    ctx.fill();
    ctx.strokeStyle = entry ? RARITY[sp.rarity].color : 'rgba(140,160,175,0.35)';
    ctx.lineWidth = entry ? 2.5 : 1.5;
    ctx.stroke();
    const lenF = { eel: 1.7, long: 1.35, cat: 1.25, koi: 1.2, round: 1.0, flat: 0.85 }[sp.shape] || 1;
    drawFish(ctx, sp, x + 63, y + 42, Math.min(27 * sp.size, 52 / (lenF + 0.78)), {
      wag: state.t * 5 + i, silhouette: !entry, alpha: entry ? 1 : 0.8,
    });
    if (entry) {
      text(ctx, sp.name, x + 59, y + 84, sp.name.length > 13 ? 12.5 : 14.5, '#ffffff', 'center', 700);
      text(ctx, `x${entry.count} · best ${entry.bestKg.toFixed(1)}kg`, x + 59, y + 103, 13.5, RARITY[sp.rarity].color, 'center', 700);
    } else {
      text(ctx, '? ? ?', x + 59, y + 86, 17, '#7d93a5', 'center');
      text(ctx, RARITY[sp.rarity].name, x + 59, y + 105, 13, '#5d7285', 'center', 700);
    }
  });
  // Day summary: what the day was worth.
  const sy = 528;
  panel(ctx, 64, sy, 768, 128, 14);
  text(ctx, 'WHAT THE DAY WAS WORTH', 88, sy + 30, 21, '#ffd98a');
  drawFishIcon(106, sy + 68, 1.05);
  text(ctx, `${state.day.catches} fish landed`, 134, sy + 68, 24, '#ffffff');
  drawCoinIcon(378, sy + 68, 13);
  text(ctx, `${state.day.coins} coins earned today`, 400, sy + 68, 24, '#ffd98a');
  text(ctx, state.day.best ? `Best: ${state.day.best.name} ${state.day.best.kg.toFixed(1)} kg` : 'Best: —', 88, sy + 104, 20, '#bcd9ea', 'left', 700);
  GOALS.forEach((g, i) => {
    const done = g.read(state) >= g.target;
    const gx = 470 + (i % 2) * 190;
    const gy = sy + 96 + Math.floor(i / 2) * 26;
    if (done) drawCheckIcon(gx + 8, gy, '#7ee787', 0.85);
    else {
      ctx.strokeStyle = '#8fb4c9';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(gx + 8, gy, 6, 0, Math.PI * 2); ctx.stroke();
    }
    text(ctx, g.label, gx + 22, gy, 15.5, done ? '#7ee787' : '#bcd9ea', 'left', 700);
  });
  // Shop column.
  const sx = 856;
  text(ctx, 'TACKLE SHOP', sx, 72, 32, '#ffd98a');
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(sx + 268, 72, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8860b';
  ctx.beginPath(); ctx.arc(sx + 268, 72, 9.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, `${state.coins}`, sx + 290, 72, 28, '#ffd98a');
  TRACKS.forEach((track, i) => {
    const y = 108 + i * 142;
    const tier = state.gear[track.id];
    const price = nextPrice(state, track);
    panel(ctx, sx, y, 356, 130, 14);
    text(ctx, `${i + 1} · ${track.title}`, sx + 18, y + 26, 18, '#bcd9ea');
    // Tier pips.
    for (let p = 0; p < 4; p++) {
      ctx.fillStyle = p <= tier ? '#ffd23c' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(sx + 250 + p * 26, y + 26, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, track.names[tier], sx + 18, y + 58, 26, '#ffffff');
    text(ctx, track.blurb[tier], sx + 18, y + 86, 16, '#bcd9ea', 'left', 600);
    if (price !== null) {
      const afford = state.coins >= price;
      roundRect(ctx, sx + 196, y + 92, 142, 30, 9);
      ctx.fillStyle = afford ? '#3fae5a' : 'rgba(120,130,140,0.6)';
      ctx.fill();
      text(ctx, `BUY  ${price}`, sx + 256, y + 108, 17, '#ffffff', 'center');
      drawCoinIcon(sx + 310, y + 108, 10);
      text(ctx, `next: ${track.names[tier + 1]}`, sx + 18, y + 108, 15.5, '#8fb4c9', 'left', 600);
    } else {
      text(ctx, 'BEST IN CLASS', sx + 18, y + 108, 17, '#7ee787');
      drawCheckIcon(sx + 168, y + 108, '#7ee787', 1);
    }
  });
  panel(ctx, sx, 540, 356, 116, 14);
  text(ctx, shopMessage, sx + 18, 572, 15.5, '#ffe9c4', 'left', 700);
  text(ctx, 'Press L or ESC to return to the water', sx + 18, 622, 16, '#bcd9ea', 'left', 600);
}

function drawHelp() {
  ctx.fillStyle = 'rgba(4,10,18,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 90, 700, 540, 20);
  text(ctx, 'HOW TO FISH', W / 2, 140, 36, '#ffd98a', 'center');
  const lines = [
    ['CAST', 'Hold SPACE / mouse to charge, release to throw.'],
    ['', 'Reeds, open water and the deep centre hold different fish.'],
    ['READ', 'Small bobber dips are nibbles — striking then scares it.'],
    ['', 'The real bite plunges with a splash. Hook it fast!'],
    ['FIGHT', 'Hold to reel, release to give line. Keep tension GREEN.'],
    ['', 'Red snaps the line. Slack shakes the hook free.'],
    ['SPOTS', 'Keys 1-3: Reed Pond, River Bend, Lantern Pier.'],
    ['TIME', 'Every 3 catches the light changes: dawn, day, dusk, night.'],
    ['SHOP', 'Press L for the log & tackle shop. Keys 1-3 buy there.'],
    ['GOAL', 'Catch 10, log 8 species, earn 600, land a Legendary.'],
  ];
  lines.forEach(([k, v], i) => {
    const y = 196 + i * 40;
    if (k) text(ctx, k, 350, y, 21, '#ffd98a');
    text(ctx, v, 470, y, 20, '#e8f2f8', 'left', 600);
  });
  text(ctx, 'Press ? or ESC to close', W / 2, 596, 18, '#bcd9ea', 'center', 600);
}

// ---------- render ----------
function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((state.rng() - 0.5) * state.shake, (state.rng() - 0.5) * state.shake);
  }
  drawScene(ctx, state);
  drawShadows();

  // Underwater hint of the hooked fish before it leaps.
  const f = state.fight;
  const tip = drawFisher(ctx, state, rodAngle, rodBend);
  lastTip = tip;

  if (state.phase === PHASE.FLYING && state.cast) {
    drawLineTo(state.cast.x, state.cast.y, 26);
    drawBobber(state.cast.x, state.cast.y, 0);
  }
  if ((state.phase === PHASE.WAITING || state.phase === PHASE.BITE) && state.cast) {
    const dip = state.bite ? state.bite.bobDip : 0;
    drawLineTo(state.cast.x, WATER_Y + dip, 74, 'rgba(240,248,255,0.75)', 1.8);
    drawBobber(state.cast.x, WATER_Y, dip);
  }
  if (state.phase === PHASE.REELING && f) {
    const sp = f.species;
    const inAir = f.leap > 0;
    const fishAngle = inAir ? Math.cos(f.leap * Math.PI) * -0.85 * f.runDir : Math.sin(state.t * 3) * 0.08;
    // Line colour tells the strain: white, amber, red.
    const lineColor = f.tension > 0.92 ? '#ff5a46' : f.tension > tensionBand(state).hi ? '#ffd23c' : 'rgba(245,250,255,0.95)';
    drawLineTo(f.x - 30 * sp.size, f.y - 6, inAir ? 6 : 30, lineColor, 2.4);
    if (!inAir) {
      // Wake and foam around the fighting fish.
      ctx.strokeStyle = 'rgba(235,248,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(f.x, WATER_Y + 6, 58 * sp.size, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawFish(ctx, sp, f.x, f.y, 52 * sp.size, {
      flip: f.runDir < 0, wag: f.wag, angle: fishAngle,
      alpha: inAir ? 1 : 0.92,
    });
  }
  drawFx();
  ctx.restore();

  drawHud();
  drawBitePrompt();
  drawPowerMeter();
  drawTensionMeter();
  if (state.phase === PHASE.CAUGHT) drawCatchCard();
  drawHintAndMessage();
  if (state.overlay === 'log') drawLogShop();
  if (state.overlay === 'help') drawHelp();
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height),
  };
}

canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const p = canvasPos(e);
  input.mouseX = p.x; input.mouseY = p.y;
  if (state.overlay === 'log') {
    // Shop BUY buttons.
    TRACKS.forEach((track, i) => {
      const y = 108 + i * 142;
      if (p.x >= 1052 && p.x <= 1194 && p.y >= y + 92 && p.y <= y + 122) {
        shopMessage = buy(state, i);
      }
    });
    return;
  }
  if (state.overlay) { state.overlay = null; return; }
  // Spot tabs + log button.
  if (p.y >= 84 && p.y <= 124) {
    for (let i = 0; i < 3; i++) {
      if (p.x >= 14 + i * 196 && p.x <= 200 + i * 196) { switchSpot(i); return; }
    }
    if (p.x >= 1010) { state.overlay = 'log'; return; }
  }
  input.held = true;
  pressAction();
});
window.addEventListener('pointerup', () => {
  if (input.held) releaseAction();
  input.held = false;
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  input.mouseX = p.x; input.mouseY = p.y;
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') {
    e.preventDefault();
    ensureAudio();
    if (!state.overlay) { input.held = true; pressAction(); }
  } else if (k === 'l' || k === 'b') {
    state.overlay = state.overlay === 'log' ? null : 'log';
  } else if (k === '?' || k === 'h') {
    state.overlay = state.overlay === 'help' ? null : 'help';
  } else if (k === 'escape') {
    state.overlay = null;
  } else if (k === 'm') {
    state.muted = !state.muted;
    say(state, state.muted ? 'Sound off (M)' : 'Sound on (M)', 1.6);
  } else if (k >= '1' && k <= '3') {
    const idx = parseInt(k, 10) - 1;
    if (state.overlay === 'log') shopMessage = buy(state, idx);
    else switchSpot(idx);
  } else if (k === 'arrowleft' || k === 'a') {
    switchSpot((state.spot + 2) % 3);
  } else if (k === 'arrowright' || k === 'd') {
    switchSpot((state.spot + 1) % 3);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    if (input.held) releaseAction();
    input.held = false;
  }
});

// ---------- deterministic screenshot scenes ----------
// ?shot=cover|bite|catch|log&seed=1 builds the exact moment with the real
// game state and renderer, frozen, so screenshots are honest renders.
function setupShot(name) {
  state.t = 14.25;
  if (name === 'cover') {
    state.spot = 2; state.time = 2;               // lantern pier at dusk
    state.coins = 486;
    state.day = { catches: 7, coins: 412, best: { name: 'Jade Pike', kg: 6.4 }, legendary: false, casts: 11 };
    state.gear = { rod: 2, bait: 2, line: 1 };
    const sp = SPECIES.find((s) => s.id === 'wyrm');
    state.cast = { x: 880, y: WATER_Y, frac: 0.8, zone: 'deep', landed: true };
    beginFight(state, sp);
    Object.assign(state.fight, {
      x: 884, y: WATER_Y - 104, dist: 0.52, tension: 0.56, stamina: 0.42,
      surge: 0.85, leap: 0.46, runDir: 1, wag: 2.1,
    });
    input.held = true;
    rodAngle = -0.78; rodBend = 0.78;
    state.message = ''; state.messageT = 0;
    for (let i = 0; i < 34; i++) spawnSplash(884 + (state.rng() - 0.5) * 130, WATER_Y, 1, 1.15);
    for (const p of state.particles) { p.y -= state.rng() * 70; p.life = 0.9; }
    spawnRipple(884, WATER_Y + 6, 2.2);
    spawnRipple(884, WATER_Y + 6, 1.3);
    state.shadows = [
      { species: SPECIES[4], x: 620, y: WATER_Y + 92, dir: 1, speed: 0, wag: 1.2, curious: false },
      { species: SPECIES[10], x: 1090, y: WATER_Y + 130, dir: -1, speed: 0, wag: 3.4, curious: false },
    ];
  } else if (name === 'bite') {
    state.spot = 0; state.time = 0;               // reed pond at dawn
    state.coins = 164;
    state.day = { catches: 3, coins: 96, best: { name: 'Reed Perch', kg: 1.1 }, legendary: false, casts: 5 };
    state.cast = { x: 812, y: WATER_Y, frac: 0.49, zone: 'mid', landed: true };
    beginWait(state);
    state.phase = PHASE.BITE;
    state.bite.bobDip = 30;
    state.bite.window = 0.7;
    state.shadows = [
      { species: SPECIES.find((s) => s.id === 'koi'), x: 856, y: WATER_Y + 40, dir: -1, speed: 0, wag: 0.8, curious: true },
      { species: SPECIES[1], x: 560, y: WATER_Y + 110, dir: 1, speed: 0, wag: 2.2, curious: false },
      { species: SPECIES[5], x: 1050, y: WATER_Y + 84, dir: -1, speed: 0, wag: 4.1, curious: false },
    ];
    rodAngle = -0.52; rodBend = 0.1;
    for (let i = 0; i < 26; i++) spawnSplash(812 + (state.rng() - 0.5) * 60, WATER_Y, 1, 1);
    for (const p of state.particles) { p.y -= state.rng() * 54; p.life = 0.9; }
    spawnRipple(812, WATER_Y + 5, 1.7);
    spawnRipple(812, WATER_Y + 5, 0.9);
  } else if (name === 'catch') {
    state.spot = 2; state.time = 3;               // lantern pier at night
    state.coins = 806;
    state.day = { catches: 8, coins: 732, best: { name: 'Lantern Wyrm', kg: 9.8 }, legendary: true, casts: 12 };
    state.gear = { rod: 2, bait: 3, line: 2 };
    for (const id of ['minnow', 'perch', 'darter', 'mullet', 'trout', 'koi', 'bass', 'moon']) {
      state.log[id] = { count: 2, bestKg: 1.4 };
    }
    const sp = SPECIES.find((s) => s.id === 'wyrm');
    state.log.wyrm = { count: 1, bestKg: 9.8 };
    state.lastCatch = { species: sp, kg: 9.8, coins: 320, isNew: true, sizeFrac: 0.48, clockMoved: false };
    state.phase = PHASE.CAUGHT;
    state.phaseT = 1.2;
    rodAngle = -0.6; rodBend = 0.15;
  } else if (name === 'log') {
    state.spot = 1; state.time = 1;
    state.coins = 486;
    state.day = { catches: 9, coins: 588, best: { name: 'Jade Pike', kg: 6.4 }, legendary: false, casts: 14 };
    state.gear = { rod: 2, bait: 2, line: 1 };
    const found = {
      minnow: [4, 0.4], perch: [3, 1.2], sunny: [2, 0.8], darter: [3, 1.0],
      mullet: [2, 1.7], guppy: [1, 0.3], trout: [2, 2.6], koi: [1, 3.1],
      bass: [1, 3.8], needle: [1, 1.9], moon: [2, 0.6], pike: [1, 6.4],
    };
    for (const [id, [count, bestKg]] of Object.entries(found)) {
      state.log[id] = { count, bestKg };
    }
    state.overlay = 'log';
    shopMessage = 'Carbon Rod bought — deep centre unlocked.';
  }
}

// ---------- boot ----------
if (shot) {
  setupShot(shot);
  render();
} else {
  say(state, 'Hold SPACE to charge your first cast. The lanterns are lit.', 4);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export { state, ROD_NAMES, BAIT_NAMES, LINE_NAMES, ZONE_LABEL };
