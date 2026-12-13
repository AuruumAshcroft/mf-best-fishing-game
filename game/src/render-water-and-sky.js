// The place itself: gradient sky with a sun or moon, two hill layers, pine
// silhouettes, animated water with sparkle and reflections, reeds or rocks
// or a lantern-lit pier depending on the spot, and the fisher with a rod
// that bends under load. Interface never sits in the water — the HUD lives
// in a top bar and the meters hug the edges.

import { paletteFor, SPOTS } from './spots-and-times.js';

export const W = 1280;
export const H = 720;
export const WATER_Y = 452;          // the waterline
export const FISHER_X = 238;         // where the fisher stands
export const FISHER_Y = 452;         // feet on the dock / shore
export const CAST_MIN_X = 430;       // nearest a bobber can land
export const CAST_MAX_X = 1210;      // farthest a bobber can land

// Deterministic pseudo-random from an integer seed, for stars and sparkles
// that must not shimmer differently every frame.
function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, r = 16) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = 'rgba(10,22,34,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,14,22,0.65)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawSky(ctx, state, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.62, pal.skyMid);
  g.addColorStop(1, pal.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  if (pal.stars > 0) {
    for (let i = 0; i < 110; i++) {
      const x = hash(i * 3 + 1) * W;
      const y = hash(i * 3 + 2) * WATER_Y * 0.72;
      const tw = 0.55 + 0.45 * Math.sin(state.t * 1.7 + i * 1.3);
      ctx.globalAlpha = pal.stars * tw * (1 - y / WATER_Y);
      ctx.fillStyle = '#ffffff';
      const r = hash(i * 3 + 3) * 1.7 + 0.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon with a soft halo.
  const orbX = state.spot === 1 ? 1010 : 1065;
  const orbY = 70 + pal.orbY * WATER_Y;
  const halo = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, pal.orbR * 4.2);
  halo.addColorStop(0, pal.glow + 'aa');
  halo.addColorStop(1, pal.glow + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(orbX - pal.orbR * 4.2, orbY - pal.orbR * 4.2, pal.orbR * 8.4, pal.orbR * 8.4);
  ctx.fillStyle = pal.orb;
  ctx.beginPath();
  ctx.arc(orbX, orbY, pal.orbR, 0, Math.PI * 2);
  ctx.fill();
  if (state.time === 3) {
    // Crescent shadow + craters.
    ctx.fillStyle = pal.skyTop;
    ctx.beginPath();
    ctx.arc(orbX - pal.orbR * 0.42, orbY - pal.orbR * 0.18, pal.orbR * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,185,160,0.5)';
    for (const [dx, dy, r] of [[0.35, 0.3, 0.14], [0.55, -0.25, 0.1], [0.15, -0.45, 0.08]]) {
      ctx.beginPath();
      ctx.arc(orbX + dx * pal.orbR, orbY + dy * pal.orbR, r * pal.orbR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Slow drifting clouds.
  ctx.fillStyle = state.time === 3 ? 'rgba(30,45,75,0.55)' : 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 5; i++) {
    const cx = ((hash(i * 7 + 4) * (W + 420) + state.t * (5 + i * 1.6)) % (W + 420)) - 210;
    const cy = 66 + hash(i * 7 + 5) * 150;
    const s = 0.7 + hash(i * 7 + 6) * 0.9;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 86 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48 * s, cy + 8 * s, 54 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 52 * s, cy + 7 * s, 58 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hillPath(ctx, baseY, amp, seed, t) {
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y + 2);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY
      - Math.sin(x * 0.0042 + seed) * amp
      - Math.sin(x * 0.011 + seed * 2.7) * amp * 0.38
      - Math.sin(x * 0.0021 + seed * 5.1) * amp * 0.6;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, WATER_Y + 2);
  ctx.closePath();
}

function drawPines(ctx, color, baseY, seed, count, scale) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = hash(seed + i * 13) * W;
    const groundY = baseY
      - Math.sin(x * 0.0042 + seed) * 46
      - Math.sin(x * 0.011 + seed * 2.7) * 17
      - Math.sin(x * 0.0021 + seed * 5.1) * 28;
    const h = (34 + hash(seed + i * 17) * 40) * scale;
    const wdt = h * 0.34;
    ctx.fillRect(x - 2, groundY - h * 0.18, 4, h * 0.2);
    for (let tier = 0; tier < 3; tier++) {
      const ty = groundY - h * (0.12 + tier * 0.27);
      const tw = wdt * (1 - tier * 0.26);
      ctx.beginPath();
      ctx.moveTo(x - tw, ty);
      ctx.lineTo(x, ty - h * 0.42);
      ctx.lineTo(x + tw, ty);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawWater(ctx, state, pal) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, pal.waterTop);
  g.addColorStop(0.25, pal.waterDeep);
  g.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Reflection column under the sun/moon.
  const orbX = state.spot === 1 ? 1010 : 1065;
  for (let i = 0; i < 42; i++) {
    const y = WATER_Y + 8 + i * 6.2;
    const spread = 26 + i * 3.4;
    const wob = Math.sin(state.t * 2.1 + i * 1.7) * 14;
    const len = spread * (0.35 + hash(i * 5 + Math.floor(state.t * 2)) * 0.65);
    ctx.globalAlpha = 0.34 * (1 - i / 46);
    ctx.fillStyle = pal.glow;
    roundRect(ctx, orbX + wob - len / 2, y, len, 3.2, 1.6);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Lantern reflections on the pier spot.
  if (SPOTS[state.spot].lanterns > 0 && state.time >= 2) {
    for (let i = 0; i < 5; i++) {
      const lx = 330 + i * 205;
      for (let j = 0; j < 16; j++) {
        const y = WATER_Y + 10 + j * 9;
        const wob = Math.sin(state.t * 2.6 + j * 1.9 + i * 3) * 9;
        ctx.globalAlpha = 0.4 * (1 - j / 17);
        ctx.fillStyle = '#ffb35c';
        roundRect(ctx, lx + wob - 16, y, 32, 3, 1.5);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Moving wave strokes.
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const row = hash(i * 11 + 1);
    const y = WATER_Y + 14 + row * (H - WATER_Y - 30);
    const speed = 9 + row * 22;
    const x = ((hash(i * 11 + 2) * (W + 240) + state.t * speed) % (W + 240)) - 120;
    const len = 26 + hash(i * 11 + 3) * 64;
    ctx.globalAlpha = 0.1 + row * 0.2;
    ctx.strokeStyle = pal.foam;
    ctx.lineWidth = 2 + row * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 3.5, x + len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Bright waterline.
  ctx.fillStyle = pal.foam;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, WATER_Y - 1, W, 2.5);
  ctx.globalAlpha = 1;
}

function drawShore(ctx, state, pal) {
  const spot = SPOTS[state.spot];
  if (spot.shore === 'pier') {
    // Wooden pier the fisher stands on, posts into the water.
    ctx.fillStyle = '#4a3423';
    for (const px of [36, 150, 264, 352]) ctx.fillRect(px, WATER_Y - 6, 16, 118);
    ctx.fillStyle = '#6e4f30';
    ctx.fillRect(0, WATER_Y - 16, 408, 18);
    ctx.fillStyle = '#86643c';
    for (let x = 4; x < 404; x += 42) ctx.fillRect(x, WATER_Y - 16, 36, 6);
    ctx.strokeStyle = 'rgba(30,18,8,0.6)';
    ctx.lineWidth = 2;
    for (let x = 42; x < 408; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y - 16);
      ctx.lineTo(x, WATER_Y + 2);
      ctx.stroke();
    }
    // Lantern posts along the far side.
    for (let i = 0; i < spot.lanterns; i++) {
      const lx = 330 + i * 205;
      ctx.fillStyle = '#2c2016';
      ctx.fillRect(lx - 3, WATER_Y - 96, 6, 96);
      ctx.fillRect(lx - 16, WATER_Y - 100, 32, 5);
      drawLantern(ctx, lx, WATER_Y - 78, state);
    }
  } else {
    // Grassy bank sloping into the water.
    const g = ctx.createLinearGradient(0, WATER_Y - 70, 0, WATER_Y + 60);
    g.addColorStop(0, pal.hillNear);
    g.addColorStop(1, pal.waterDeep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y - 64);
    ctx.quadraticCurveTo(210, WATER_Y - 30, 400, WATER_Y + 26);
    ctx.lineTo(400, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    if (spot.shore === 'rocks') {
      ctx.fillStyle = '#5a6672';
      for (const [rx, ry, rr] of [[330, WATER_Y + 8, 34], [392, WATER_Y + 26, 24], [120, WATER_Y - 34, 26], [52, WATER_Y - 18, 18]]) {
        ctx.beginPath();
        ctx.ellipse(rx, ry, rr, rr * 0.62, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.ellipse(rx - rr * 0.3, ry - rr * 0.28, rr * 0.45, rr * 0.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5a6672';
      }
    }
  }
  if (spot.shore === 'reeds' || spot.shore === 'pier') {
    drawReeds(ctx, state, pal, spot.shore === 'reeds' ? 26 : 10);
  }
  // A tackle box and bucket by the fisher's feet.
  ctx.fillStyle = '#b03a2e';
  roundRect(ctx, FISHER_X - 96, FISHER_Y - 30, 52, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#7e281e';
  ctx.fillRect(FISHER_X - 96, FISHER_Y - 30, 52, 8);
  ctx.fillStyle = '#8a9ba8';
  ctx.beginPath();
  ctx.moveTo(FISHER_X + 52, FISHER_Y - 34);
  ctx.lineTo(FISHER_X + 92, FISHER_Y - 34);
  ctx.lineTo(FISHER_X + 86, FISHER_Y);
  ctx.lineTo(FISHER_X + 58, FISHER_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d6d7a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(FISHER_X + 72, FISHER_Y - 34, 19, Math.PI, 0);
  ctx.stroke();
}

export function drawLantern(ctx, x, y, state) {
  const flicker = 0.9 + Math.sin(state.t * 9 + x) * 0.06 + Math.sin(state.t * 23 + x * 2) * 0.04;
  const lit = state.time >= 2;
  if (lit) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 74 * flicker);
    halo.addColorStop(0, 'rgba(255,180,90,0.55)');
    halo.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 80, y - 80, 160, 160);
  }
  // A paper-and-wood lantern, drawn (never a glyph): cap, ribbed amber
  // shade with a flame inside, and a base. No diagonal cross-frame — that
  // read as a missing-glyph box at screenshot size.
  ctx.fillStyle = '#241a10';
  ctx.fillRect(x - 4, y - 25, 8, 5);                    // hanging knob
  ctx.beginPath();                                       // top cap
  ctx.moveTo(x - 15, y - 13);
  ctx.lineTo(x - 9, y - 21);
  ctx.lineTo(x + 9, y - 21);
  ctx.lineTo(x + 15, y - 13);
  ctx.closePath();
  ctx.fill();
  const shade = ctx.createLinearGradient(x, y - 13, x, y + 15);
  shade.addColorStop(0, lit ? '#ffe3a3' : '#d7e2e8');
  shade.addColorStop(0.55, lit ? '#ffc46b' : '#b9c9d2');
  shade.addColorStop(1, lit ? '#ff9e4a' : '#9fb4c0');
  ctx.fillStyle = shade;
  ctx.beginPath();                                       // bulging shade
  ctx.moveTo(x - 12, y - 13);
  ctx.quadraticCurveTo(x - 16, y + 1, x - 11, y + 15);
  ctx.lineTo(x + 11, y + 15);
  ctx.quadraticCurveTo(x + 16, y + 1, x + 12, y - 13);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    // Teardrop flame.
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.moveTo(x, y - 8 * flicker);
    ctx.quadraticCurveTo(x + 5, y + 2, x + 3.4, y + 8);
    ctx.quadraticCurveTo(x, y + 11, x - 3.4, y + 8);
    ctx.quadraticCurveTo(x - 5, y + 2, x, y - 8 * flicker);
    ctx.fill();
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 2.2, 3.6 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Vertical ribs following the shade's bulge.
  ctx.strokeStyle = 'rgba(90,50,16,0.55)';
  ctx.lineWidth = 1.6;
  for (const dx of [-7.5, 0, 7.5]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.82, y - 13);
    ctx.quadraticCurveTo(x + dx * 1.22, y + 1, x + dx * 0.82, y + 15);
    ctx.stroke();
  }
  ctx.fillStyle = '#241a10';
  ctx.fillRect(x - 13, y - 14.5, 26, 3);                 // top band
  ctx.beginPath();                                       // base
  ctx.moveTo(x - 14, y + 15);
  ctx.lineTo(x + 14, y + 15);
  ctx.lineTo(x + 10, y + 21);
  ctx.lineTo(x - 10, y + 21);
  ctx.closePath();
  ctx.fill();
}

function drawReeds(ctx, state, pal, count) {
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = 356 + hash(i * 19 + 2) * 120 + (i % 5 === 0 ? 640 + hash(i * 19 + 3) * 200 : 0);
    const h = 62 + hash(i * 19 + 4) * 66;
    const sway = Math.sin(state.t * 1.4 + i * 1.7) * 7;
    ctx.strokeStyle = state.time === 3 ? '#16302a' : '#2f6b3a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y + 16);
    ctx.quadraticCurveTo(x + sway * 0.4, WATER_Y + 16 - h * 0.6, x + sway, WATER_Y + 16 - h);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#6e4a2a';
      ctx.beginPath();
      ctx.ellipse(x + sway, WATER_Y + 8 - h, 5, 15, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawScene(ctx, state) {
  const pal = paletteFor(state.time);
  drawSky(ctx, state, pal);
  ctx.fillStyle = pal.hillFar;
  hillPath(ctx, WATER_Y - 96, 46, 1.7, state.t);
  ctx.fill();
  drawPines(ctx, pal.hillFar, WATER_Y - 96, 1.7, 26, 0.8);
  ctx.fillStyle = pal.hillNear;
  hillPath(ctx, WATER_Y - 34, 30, 4.3, state.t);
  ctx.fill();
  drawPines(ctx, pal.hillNear, WATER_Y - 34, 4.3, 18, 1.05);
  drawWater(ctx, state, pal);
  drawShore(ctx, state, pal);
  // Fireflies drift over the water once the light goes — the pier's namesake
  // glow, echoed. Deterministic paths so screenshots stay honest.
  if (state.time >= 2) {
    for (let i = 0; i < 26; i++) {
      const fx = 380 + hash(i * 23 + 1) * 840 + Math.sin(state.t * 0.6 + i * 2.1) * 26;
      const fy = WATER_Y - 26 - hash(i * 23 + 2) * 130 + Math.cos(state.t * 0.83 + i * 1.7) * 14;
      const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(state.t * 1.9 + i * 2.7), 2);
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 13);
      g.addColorStop(0, `rgba(255,232,150,${0.85 * pulse})`);
      g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,246,200,${pulse})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return pal;
}

// The fisher: straw hat, teal coat, boots; the rod bends by `bend` (0..1)
// and points along `rodAngle`. Returns the rod tip so the line can start
// exactly there.
export function drawFisher(ctx, state, rodAngle, bend) {
  const x = FISHER_X;
  const y = FISHER_Y;
  const bob = Math.sin(state.t * 1.8) * 1.6;
  ctx.save();
  ctx.translate(x, y + bob * 0.3);

  // Legs and boots.
  ctx.strokeStyle = '#33414f';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -62);
  ctx.lineTo(-16, -8);
  ctx.moveTo(8, -62);
  ctx.lineTo(22, -8);
  ctx.stroke();
  ctx.fillStyle = '#241a10';
  roundRect(ctx, -30, -12, 30, 12, 5);
  ctx.fill();
  roundRect(ctx, 12, -12, 30, 12, 5);
  ctx.fill();

  // Coat.
  const coat = ctx.createLinearGradient(0, -150, 0, -50);
  coat.addColorStop(0, '#1f7a72');
  coat.addColorStop(1, '#14524c');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-24, -56);
  ctx.quadraticCurveTo(-30, -118, -14, -140);
  ctx.lineTo(18, -140);
  ctx.quadraticCurveTo(30, -112, 26, -56);
  ctx.quadraticCurveTo(0, -46, -24, -56);
  ctx.fill();
  ctx.fillStyle = '#f2b64e';
  ctx.fillRect(-3, -140, 6, 84);
  // Scarf.
  ctx.fillStyle = '#e56b6f';
  roundRect(ctx, -16, -146, 36, 13, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, -136);
  ctx.quadraticCurveTo(-30, -110 + Math.sin(state.t * 2.4) * 4, -22, -92);
  ctx.lineTo(-8, -96);
  ctx.quadraticCurveTo(-12, -116, -6, -134);
  ctx.closePath();
  ctx.fill();

  // Head and straw hat.
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(2, -160, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath();
  ctx.arc(10, -162, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(11, -152, 6, 0.3, 1.7);
  ctx.stroke();
  ctx.fillStyle = '#e8c873';
  ctx.beginPath();
  ctx.ellipse(0, -174, 40, 10, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -180, 21, 13, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#b03a2e';
  ctx.fillRect(-21, -182, 42, 6);

  // Arms reaching to the rod grip.
  const gripX = 34;
  const gripY = -104;
  ctx.strokeStyle = '#1f7a72';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(12, -130);
  ctx.quadraticCurveTo(30, -122, gripX + 6, gripY + 4);
  ctx.moveTo(6, -124);
  ctx.quadraticCurveTo(20, -108, gripX - 8, gripY + 12);
  ctx.stroke();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(gripX + 8, gripY + 2, 7, 0, Math.PI * 2);
  ctx.arc(gripX - 10, gripY + 13, 7, 0, Math.PI * 2);
  ctx.fill();

  // Rod: a tapered curve from grip to tip, bending toward the fish.
  const rodLen = 252;
  const tipX = gripX + Math.cos(rodAngle) * rodLen;
  const tipY = gripY + Math.sin(rodAngle) * rodLen + bend * 66;
  const ctrlX = gripX + Math.cos(rodAngle) * rodLen * 0.55;
  const ctrlY = gripY + Math.sin(rodAngle) * rodLen * 0.55 + bend * 14;
  ctx.strokeStyle = '#5a3d22';
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const t0 = i / 4;
    const t1 = (i + 1) / 4;
    const p = (t) => [
      (1 - t) * (1 - t) * gripX + 2 * (1 - t) * t * ctrlX + t * t * tipX,
      (1 - t) * (1 - t) * gripY + 2 * (1 - t) * t * ctrlY + t * t * tipY,
    ];
    const [ax, ay] = p(t0);
    const [bx, by] = p(t1);
    ctx.lineWidth = 6.5 - i * 1.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  // Reel.
  ctx.fillStyle = '#8a9ba8';
  ctx.beginPath();
  ctx.arc(gripX - 2, gripY + 14, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33414f';
  ctx.beginPath();
  ctx.arc(gripX - 2, gripY + 14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return { x: x + tipX, y: y + bob * 0.3 + tipY, gripX: x + gripX, gripY: y + gripY };
}
