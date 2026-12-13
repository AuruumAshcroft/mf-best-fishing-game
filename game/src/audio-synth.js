// All sound is synthesised with WebAudio: no audio files, no network.
// A cast whooshes, the bobber plops, a bite splashes, the reel clicks under
// load, and a landed fish gets a little pentatonic jingle pitched by rarity.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, filterFreq, vol = 0.3, type = 'lowpass', delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  cast()    { noise(0.45, 1800, 0.18, 'bandpass'); tone(320, 0.4, 'sine', 0.06, 90); },
  plop()    { tone(420, 0.16, 'sine', 0.25, 110); noise(0.12, 900, 0.12); },
  nibble()  { tone(660, 0.07, 'triangle', 0.12, 520); },
  bite()    { noise(0.35, 2400, 0.35, 'highpass'); tone(880, 0.18, 'square', 0.08, 1320); },
  hook()    { tone(220, 0.2, 'sawtooth', 0.12, 440); noise(0.2, 1500, 0.2); },
  reelClick(intensity) { noise(0.03, 3000, 0.05 + intensity * 0.08, 'highpass'); },
  strain()  { tone(140, 0.25, 'sawtooth', 0.1, 110); },
  snap()    { noise(0.15, 4000, 0.3, 'highpass'); tone(900, 0.3, 'sawtooth', 0.12, 120); },
  splash(big) { noise(big ? 0.7 : 0.4, 1200, big ? 0.4 : 0.25); tone(180, 0.4, 'sine', 0.15, 60); },
  coin()    { tone(1320, 0.09, 'square', 0.07); tone(1760, 0.16, 'square', 0.07, null, 0.08); },
  buy()     { tone(880, 0.1, 'triangle', 0.15); tone(1174, 0.18, 'triangle', 0.15, null, 0.09); },
  denied()  { tone(196, 0.22, 'square', 0.1, 147); },
  jingle(rarity) {
    const base = [523, 587, 659, 784][rarity] || 523;
    const notes = rarity >= 3 ? [1, 1.25, 1.5, 2, 2.5, 3] : [1, 1.25, 1.5, 2];
    notes.forEach((m, i) => tone(base * m, 0.34, 'triangle', 0.2, null, i * 0.11));
    if (rarity >= 2) noise(0.8, 6000, 0.06, 'highpass', 0.2);
  },
};
