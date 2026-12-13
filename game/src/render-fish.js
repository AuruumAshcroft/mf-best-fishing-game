// Drawing fish that look like their species: six body plans (round, long,
// flat, eel, koi, catfish), five patterns (plain, stripes, spots, patches,
// glow), a wagging tail, a watching eye. Used in the water, on the line,
// on the reward card and in the collection log — one painter, every size.

// Body outlines as half-width profiles, nose at +1, tail joint at -1.
const PROFILES = {
  round: { len: 1.0,  half: [0.02, 0.30, 0.46, 0.52, 0.48, 0.36, 0.20, 0.08] },
  long:  { len: 1.35, half: [0.02, 0.16, 0.26, 0.30, 0.27, 0.20, 0.11, 0.05] },
  flat:  { len: 0.85, half: [0.05, 0.42, 0.62, 0.68, 0.58, 0.38, 0.16, 0.06] },
  eel:   { len: 1.7,  half: [0.06, 0.15, 0.18, 0.17, 0.15, 0.12, 0.08, 0.04] },
  koi:   { len: 1.2,  half: [0.10, 0.30, 0.42, 0.46, 0.40, 0.28, 0.15, 0.07] },
  cat:   { len: 1.25, half: [0.16, 0.40, 0.48, 0.46, 0.38, 0.26, 0.14, 0.07] },
};

function bodyPath(ctx, profile, size) {
  const n = profile.half.length;
  const pts = profile.half.map((h, i) => {
    const x = (1 - (i / (n - 1)) * 2) * size * profile.len;
    return [x, h * size];
  });
  ctx.beginPath();
  ctx.moveTo(pts[0][0], 0);
  for (let i = 1; i < n; i++) {
    const [x, y] = pts[i];
    const [px, py] = pts[i - 1];
    ctx.quadraticCurveTo(px, -py, (px + x) / 2, -(py + y) / 2);
  }
  ctx.lineTo(pts[n - 1][0], 0);
  for (let i = n - 2; i >= 0; i--) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    ctx.quadraticCurveTo(nx, ny, (nx + x) / 2, (ny + y) / 2);
  }
  ctx.closePath();
}

// Draw one fish centred at (x, y), facing +x when flip is false.
// size is the half-height scale in pixels; wag is tail phase in radians.
export function drawFish(ctx, species, x, y, size, opts = {}) {
  const { flip = false, angle = 0, wag = 0, silhouette = false, alpha = 1 } = opts;
  const profile = PROFILES[species.shape] || PROFILES.round;
  const body = silhouette ? 'rgba(8,20,32,0.85)' : species.body;
  const belly = silhouette ? 'rgba(8,20,32,0.85)' : species.belly;
  const fin = silhouette ? 'rgba(8,20,32,0.85)' : species.fin;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);

  // Tail fin, wagging around the tail joint. Spread scales with body depth
  // so a slim eel does not get a sail and a flat bluegill keeps its fan.
  const tailX = -size * profile.len;
  const wagY = Math.sin(wag) * size * 0.34;
  const spread = Math.min(0.62, Math.max(0.3, profile.half[3] * 1.35));
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(tailX + size * 0.1, 0);
  ctx.quadraticCurveTo(tailX - size * 0.55, -size * spread * 0.9 + wagY, tailX - size * 0.78, -size * spread + wagY);
  ctx.quadraticCurveTo(tailX - size * 0.5, wagY * 0.6, tailX - size * 0.78, size * spread + wagY);
  ctx.quadraticCurveTo(tailX - size * 0.55, size * spread * 0.9 + wagY, tailX + size * 0.1, 0);
  ctx.fill();

  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(size * 0.25, -size * profile.half[2] * 0.92);
  ctx.quadraticCurveTo(-size * 0.15, -size * (profile.half[3] + 0.34), -size * 0.55, -size * profile.half[4] * 0.9);
  ctx.quadraticCurveTo(-size * 0.1, -size * profile.half[3] * 0.8, size * 0.25, -size * profile.half[2] * 0.92);
  ctx.fill();

  // Body with a belly gradient.
  bodyPath(ctx, profile, size);
  const grad = ctx.createLinearGradient(0, -size, 0, size);
  grad.addColorStop(0, body);
  grad.addColorStop(0.55, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,35,0.35)';
  ctx.lineWidth = Math.max(1, size * 0.045);
  ctx.stroke();

  if (!silhouette) {
    ctx.save();
    bodyPath(ctx, profile, size);
    ctx.clip();
    drawPattern(ctx, species, profile, size);
    // Scale sheen along the flank.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(size * 0.1, -size * 0.22, size * profile.len * 0.62, size * 0.2, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pectoral fin.
  ctx.fillStyle = fin;
  ctx.save();
  ctx.translate(size * 0.34, size * 0.18);
  ctx.rotate(0.7 + Math.sin(wag * 1.3) * 0.25);
  ctx.beginPath();
  ctx.ellipse(-size * 0.16, 0, size * 0.26, size * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill curve and eye.
  if (!silhouette) {
    ctx.strokeStyle = 'rgba(10,25,35,0.4)';
    ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath();
    ctx.arc(size * 0.52, 0, size * 0.34, -1.1, 1.1);
    ctx.stroke();
    // Eye sized to the head depth, not the body scale — slim fish, slim eye.
    const eyeR = Math.min(size * 0.13, size * profile.half[1] * 0.52);
    const eyeX = size * Math.min(0.68, profile.len * 0.62);
    const eyeY = -size * profile.half[1] * 0.34;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10202c';
    ctx.beginPath();
    ctx.arc(eyeX + eyeR * 0.25, eyeY, eyeR * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeX + eyeR * 0.45, eyeY - eyeR * 0.35, eyeR * 0.24, 0, Math.PI * 2);
    ctx.fill();
    // Mouth.
    ctx.strokeStyle = 'rgba(10,25,35,0.55)';
    ctx.beginPath();
    ctx.arc(size * profile.len * 0.94, size * 0.06, size * 0.1, 0.4, 2.4);
    ctx.stroke();
  }

  // Catfish whiskers.
  if (species.shape === 'cat') {
    ctx.strokeStyle = silhouette ? body : species.fin;
    ctx.lineWidth = Math.max(1.2, size * 0.05);
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(size * profile.len * 0.9, s * size * 0.08);
      ctx.quadraticCurveTo(size * (profile.len + 0.35), s * size * 0.3, size * (profile.len + 0.55), s * size * 0.52);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPattern(ctx, species, profile, size) {
  const L = size * profile.len;
  if (species.pattern === 'stripes') {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha *= 0.55;
    for (let i = 0; i < 5; i++) {
      const x = L * 0.55 - i * size * 0.34;
      ctx.save();
      ctx.translate(x, 0);
      ctx.rotate(0.18);
      ctx.fillRect(-size * 0.09, -size, size * 0.18, size * 2);
      ctx.restore();
    }
    ctx.globalAlpha /= 0.55;
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha *= 0.6;
    const spots = [[0.5,-0.2],[0.15,0.12],[-0.2,-0.28],[-0.5,0.05],[0.35,0.3],[-0.05,-0.05],[-0.72,-0.12]];
    for (const [fx, fy] of spots) {
      ctx.beginPath();
      ctx.arc(fx * L, fy * size, size * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha /= 0.6;
  } else if (species.pattern === 'patch') {
    ctx.fillStyle = species.fin;
    const patches = [[0.45,-0.25,0.34],[-0.1,0.18,0.4],[-0.6,-0.15,0.3]];
    for (const [fx, fy, r] of patches) {
      ctx.beginPath();
      ctx.ellipse(fx * L, fy * size, r * size, r * size * 0.72, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'glow') {
    // A row of lantern dots along the lateral line — the namesake glow.
    for (let i = 0; i < 7; i++) {
      const x = L * 0.7 - i * size * 0.3;
      const y = Math.sin(i * 1.1) * size * 0.08;
      const g = ctx.createRadialGradient(x, y, 0, x, y, size * 0.22);
      g.addColorStop(0, 'rgba(255,230,160,0.95)');
      g.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
