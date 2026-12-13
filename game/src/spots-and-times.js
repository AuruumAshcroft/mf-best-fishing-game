// The three places you can fish and the four hours the day moves through.
// Each spot/time pair is a palette: sky gradient, sun or moon, hill layers,
// water colours. The renderer only reads these numbers; the bite logic reads
// spot/time indices to decide which fish are feeding.

export const TIMES = [
  { id: 'dawn',  label: 'Dawn',  icon: 'sunrise' },
  { id: 'day',   label: 'Day',   icon: 'sun' },
  { id: 'dusk',  label: 'Dusk',  icon: 'sunset' },
  { id: 'night', label: 'Night', icon: 'moon' },
];

export const SPOTS = [
  {
    id: 'pond', name: 'Reed Pond', tagline: 'Koi hide in the reeds at first light',
    shore: 'reeds', dock: false, lanterns: 0,
  },
  {
    id: 'river', name: 'River Bend', tagline: 'Fast water, amber trout, old sturgeon',
    shore: 'rocks', dock: false, lanterns: 0,
  },
  {
    id: 'pier', name: 'Lantern Pier', tagline: 'Bass and worse things rise after dark',
    shore: 'pier', dock: true, lanterns: 5,
  },
];

// palette[timeIdx] — sky top/bottom, celestial body, hills far/near,
// water surface/deep, foam tint, ambient darkness for the fisher.
export const PALETTES = [
  { skyTop:'#3a4a7a', skyMid:'#c96f4a', skyBot:'#f7c873', orb:'#ffd98a', orbY:0.34, orbR:34,
    hillFar:'#4a5578', hillNear:'#2f3d33', waterTop:'#7a6a8a', waterDeep:'#22354d',
    foam:'#ffe9c4', dark:0.25, stars:0.25, glow:'#ffb35c' },
  { skyTop:'#2f7fc4', skyMid:'#7ec3e8', skyBot:'#d8f0f7', orb:'#fff3b0', orbY:0.16, orbR:40,
    hillFar:'#6fa287', hillNear:'#2f5d3a', waterTop:'#3e9db8', waterDeep:'#155e75',
    foam:'#ffffff', dark:0, stars:0, glow:'#ffffff' },
  { skyTop:'#2b2a5e', skyMid:'#8a3b6e', skyBot:'#f28c5a', orb:'#ffb36b', orbY:0.40, orbR:38,
    hillFar:'#3d3358', hillNear:'#1f2b26', waterTop:'#5e4a7a', waterDeep:'#1b2440',
    foam:'#ffd9b0', dark:0.4, stars:0.45, glow:'#ff9a5c' },
  { skyTop:'#060b24', skyMid:'#12204a', skyBot:'#1e3a5f', orb:'#f4f1de', orbY:0.18, orbR:30,
    hillFar:'#101c33', hillNear:'#0a141f', waterTop:'#14304d', waterDeep:'#060f1e',
    foam:'#bcd9ea', dark:0.65, stars:1, glow:'#ffd98a' },
];

export function paletteFor(timeIdx) {
  return PALETTES[timeIdx % PALETTES.length];
}

// Where a cast lands decides the water zone: close casts hug the reeds,
// long casts reach the deep centre where the big fish hold.
export function zoneForCast(frac) {
  if (frac < 0.38) return 'near';
  if (frac < 0.72) return 'mid';
  return 'deep';
}

export const ZONE_LABEL = { near: 'the reeds', mid: 'open water', deep: 'the deep centre' };
