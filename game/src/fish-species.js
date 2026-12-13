// The eighteen fish of Lantern Tide: what each one looks like, where and when
// it feeds, how hard it fights, and what the market pays for it.
//
// shape:  'round' | 'long' | 'flat' | 'eel' | 'koi' | 'cat'  (body plan)
// pattern:'plain' | 'stripes' | 'spots' | 'glow' | 'patch'
// spot:   0 reed pond, 1 river bend, 2 lantern pier, -1 anywhere
// time:   0 dawn, 1 day, 2 dusk, 3 night, -1 any time
// zone:   'near' reeds/shore, 'mid' open water, 'deep' far water, 'any'

export const RARITY = [
  { name: 'Common',    color: '#cfd8dc', mult: 1 },
  { name: 'Rare',      color: '#4fc3f7', mult: 2.2 },
  { name: 'Epic',      color: '#ba68c8', mult: 4.5 },
  { name: 'Legendary', color: '#ffb300', mult: 10 },
];

export const SPECIES = [
  // ---- Common: the bread and butter of every spot ----
  { id:'minnow',   name:'Pale Minnow',     rarity:0, shape:'long',  pattern:'plain',   body:'#b8c9c2', belly:'#eef4ee', fin:'#7d9b8e', size:0.55, kg:[0.1,0.5],  coins:6,   spot:-1, time:-1, zone:'near', fight:0.35, speed:0.7 },
  { id:'perch',    name:'Reed Perch',      rarity:0, shape:'round', pattern:'stripes', body:'#8fae4e', belly:'#e8e4b8', fin:'#d97b3f', size:0.8,  kg:[0.3,1.4],  coins:10,  spot:0,  time:1,  zone:'near', fight:0.5,  speed:0.8 },
  { id:'sunny',    name:'Sunny Bluegill',  rarity:0, shape:'flat',  pattern:'patch',   body:'#4e7fae', belly:'#f2b64e', fin:'#2e4a6b', size:0.7,  kg:[0.2,0.9],  coins:9,   spot:0,  time:1,  zone:'near', fight:0.45, speed:0.75 },
  { id:'darter',   name:'River Darter',    rarity:0, shape:'long',  pattern:'stripes', body:'#6b8f71', belly:'#e6ecd8', fin:'#c44b3a', size:0.75, kg:[0.3,1.2],  coins:11,  spot:1,  time:-1, zone:'mid',  fight:0.6,  speed:1.1 },
  { id:'mullet',   name:'Pier Mullet',     rarity:0, shape:'long',  pattern:'plain',   body:'#9db4bd', belly:'#f0f4f4', fin:'#5d7a85', size:0.9,  kg:[0.5,2.0],  coins:13,  spot:2,  time:-1, zone:'mid',  fight:0.65, speed:1.0 },
  { id:'guppy',    name:'Ember Guppy',     rarity:0, shape:'round', pattern:'spots',   body:'#e08a4e', belly:'#f7ddae', fin:'#b03a2e', size:0.5,  kg:[0.1,0.4],  coins:7,   spot:0,  time:0,  zone:'near', fight:0.3,  speed:0.9 },
  // ---- Rare: need the right spot, hour, or bait ----
  { id:'trout',    name:'Amber Trout',     rarity:1, shape:'long',  pattern:'spots',   body:'#c98a4b', belly:'#f3e2c2', fin:'#8a4b2a', size:1.05, kg:[0.8,3.2],  coins:26,  spot:1,  time:0,  zone:'mid',  fight:0.85, speed:1.25 },
  { id:'koi',      name:'Blossom Koi',     rarity:1, shape:'koi',   pattern:'patch',   body:'#f4ede1', belly:'#fffaf0', fin:'#e56b6f', size:1.1,  kg:[1.0,4.0],  coins:34,  spot:0,  time:2,  zone:'mid',  fight:0.8,  speed:0.85 },
  { id:'bass',     name:'Lantern Bass',    rarity:1, shape:'round', pattern:'stripes', body:'#3e6b5e', belly:'#d8e6c8', fin:'#22473c', size:1.15, kg:[1.2,4.5],  coins:32,  spot:2,  time:3,  zone:'deep', fight:1.0,  speed:1.05 },
  { id:'catfish',  name:'Mud Catfish',     rarity:1, shape:'cat',   pattern:'plain',   body:'#5d5a6e', belly:'#b8b2c4', fin:'#3c3a4a', size:1.25, kg:[1.5,6.0],  coins:30,  spot:1,  time:3,  zone:'deep', fight:1.05, speed:0.7 },
  { id:'needle',   name:'Silver Needlefish',rarity:1, shape:'long', pattern:'plain',   body:'#cfe3ea', belly:'#ffffff', fin:'#7fb3c8', size:1.0,  kg:[0.6,2.4],  coins:28,  spot:2,  time:1,  zone:'mid',  fight:0.9,  speed:1.5 },
  { id:'moon',     name:'Moon Tetra',      rarity:1, shape:'flat',  pattern:'glow',    body:'#7e9fd4', belly:'#e6efff', fin:'#4a6fb5', size:0.65, kg:[0.2,0.8],  coins:24,  spot:0,  time:3,  zone:'near', fight:0.55, speed:1.2 },
  // ---- Epic: strong gear and patience ----
  { id:'pike',     name:'Jade Pike',       rarity:2, shape:'long',  pattern:'spots',   body:'#2e7d5b', belly:'#cfe8c8', fin:'#14532d', size:1.5,  kg:[3.0,9.0],  coins:75,  spot:1,  time:2,  zone:'deep', fight:1.35, speed:1.35 },
  { id:'sturgeon', name:'Old Sturgeon',    rarity:2, shape:'cat',   pattern:'plain',   body:'#6e6259', belly:'#d8cfc2', fin:'#453c33', size:1.7,  kg:[5.0,16.0], coins:95,  spot:1,  time:-1, zone:'deep', fight:1.5,  speed:0.75 },
  { id:'ghost',    name:'Ghost Eel',       rarity:2, shape:'eel',   pattern:'glow',    body:'#a8c8d8', belly:'#eef7fa', fin:'#5d8aa8', size:1.45, kg:[1.5,5.0],  coins:88,  spot:2,  time:3,  zone:'deep', fight:1.3,  speed:1.15 },
  { id:'goldkoi',  name:'Golden Koi',      rarity:2, shape:'koi',   pattern:'patch',   body:'#f2b93c', belly:'#ffe9a8', fin:'#d97b1e', size:1.3,  kg:[2.0,6.5],  coins:110, spot:0,  time:0,  zone:'mid',  fight:1.15, speed:0.95 },
  // ---- Legendary: one per spot, the day's story ----
  { id:'wyrm',     name:'Lantern Wyrm',    rarity:3, shape:'eel',   pattern:'glow',    body:'#ff8a3c', belly:'#ffe3b3', fin:'#c2410c', size:1.9,  kg:[6.0,14.0], coins:320, spot:2,  time:3,  zone:'deep', fight:1.9,  speed:1.3 },
  { id:'king',     name:'River King',      rarity:3, shape:'round', pattern:'stripes', body:'#7c3aed', belly:'#e9d5ff', fin:'#4c1d95', size:1.85, kg:[8.0,20.0], coins:350, spot:1,  time:2,  zone:'deep', fight:2.0,  speed:1.1 },
];

// Pick the fish that takes the bait. Weights favour the right spot, the right
// hour and the right water zone; better bait lifts the rare end of the table.
export function pickSpecies(rng, spotIdx, timeIdx, zone, baitTier) {
  const weights = SPECIES.map((s) => {
    let w = [100, 34, 9, 1.6][s.rarity];
    if (s.spot === spotIdx) w *= 3.2; else if (s.spot !== -1) w *= 0.12;
    if (s.time === timeIdx) w *= 2.6; else if (s.time !== -1) w *= 0.25;
    if (s.zone === zone) w *= 2.8; else if (s.zone !== 'any') w *= 0.3;
    if (baitTier >= 1 && s.rarity >= 1) w *= 1.8;
    if (baitTier >= 2 && s.rarity >= 2) w *= 2.4;
    if (baitTier >= 3 && s.rarity >= 3) w *= 3.0;
    return w;
  });
  let total = 0;
  for (const w of weights) total += w;
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

// A caught fish gets a weight inside its range, skewed small; the price is
// the base value scaled by how heavy this one is and by rarity.
export function weighAndPrice(rng, species) {
  const t = Math.pow(rng(), 1.6);
  const kg = species.kg[0] + (species.kg[1] - species.kg[0]) * t;
  const sizeFrac = (kg - species.kg[0]) / (species.kg[1] - species.kg[0]);
  const coins = Math.round(species.coins * (0.7 + sizeFrac * 0.9) * (1 + sizeFrac * 0.4));
  return { kg: Math.round(kg * 10) / 10, coins, sizeFrac };
}
